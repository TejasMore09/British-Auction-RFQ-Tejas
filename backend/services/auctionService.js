import { pool } from '../db.js';

const TRIGGER_TYPES = ['BID_RECEIVED', 'ANY_RANK_CHANGE', 'L1_RANK_CHANGE'];
const MINUTE = 60 * 1000;

function httpError(status, message) {
  return Object.assign(new Error(message), { status });
}

export function getStatus(rfq, now = new Date()) {
  if (now < rfq.bid_start_time) return 'UPCOMING';
  if (now < rfq.bid_close_time) return 'ACTIVE';
  return rfq.bid_close_time >= rfq.forced_close_time ? 'FORCE_CLOSED' : 'CLOSED';
}

function addLog(db, rfqId, eventType, description, previousClose = null, newClose = null) {
  return db.query(
    `INSERT INTO activity_logs (rfq_id, event_type, description, previous_close_time, new_close_time)
     VALUES ($1, $2, $3, $4, $5)`,
    [rfqId, eventType, description, previousClose, newClose]
  );
}

async function getRanking(db, rfqId) {
  const { rows } = await db.query(
    `SELECT * FROM (
       SELECT DISTINCT ON (LOWER(carrier_name)) * FROM bids
       WHERE rfq_id = $1
       ORDER BY LOWER(carrier_name), created_at DESC
     ) latest
     ORDER BY total_amount, created_at`,
    [rfqId]
  );
  return rows.map((bid, index) => ({ ...bid, rank: `L${index + 1}` }));
}

function sameCarrier(a, b) {
  return a.carrier_name.toLowerCase() === b.carrier_name.toLowerCase();
}

function getExtensionReason(rfq, now, before, after, carrier) {
  const windowStart = rfq.bid_close_time.getTime() - rfq.trigger_window_minutes * MINUTE;
  if (now.getTime() < windowStart) return null;

  if (rfq.trigger_type === 'BID_RECEIVED') {
    return `Bid received from ${carrier} in the last ${rfq.trigger_window_minutes} minutes`;
  }
  if (rfq.trigger_type === 'ANY_RANK_CHANGE') {
    const rankChanged = before.some((bid, i) => !sameCarrier(bid, after[i]));
    return rankChanged ? `Supplier ranking changed after bid from ${carrier}` : null;
  }
  const l1Changed = before.length > 0 && !sameCarrier(before[0], after[0]);
  return l1Changed ? `L1 changed from ${before[0].carrier_name} to ${after[0].carrier_name}` : null;
}

export async function createRfq(body) {
  const { name, referenceId, bidStartTime, bidCloseTime, forcedCloseTime, pickupDate, triggerWindowMinutes, extensionMinutes, triggerType } = body;

  if (!TRIGGER_TYPES.includes(triggerType)) throw httpError(400, 'Invalid trigger type');
  if (new Date(bidCloseTime) <= new Date(bidStartTime)) throw httpError(400, 'Bid close time must be after bid start time');
  if (new Date(forcedCloseTime) <= new Date(bidCloseTime)) throw httpError(400, 'Forced close time must be later than bid close time');

  const { rows } = await pool.query(
    `INSERT INTO rfqs (reference_id, name, bid_start_time, bid_close_time, original_bid_close_time,
                       forced_close_time, pickup_date, trigger_window_minutes, extension_minutes, trigger_type)
     VALUES ($1, $2, $3, $4, $4, $5, $6, $7, $8, $9)
     RETURNING *`,
    [referenceId || `RFQ-${Date.now() % 1000000}`, name, bidStartTime, bidCloseTime, forcedCloseTime,
     pickupDate, triggerWindowMinutes, extensionMinutes, triggerType]
  );
  await addLog(pool, rows[0].id, 'RFQ_CREATED', `RFQ created (X = ${triggerWindowMinutes} min, Y = ${extensionMinutes} min)`);
  return rows[0];
}

export async function listRfqs() {
  const { rows } = await pool.query(
    `SELECT r.*, MIN(b.total_amount) AS lowest_bid, COUNT(b.id)::int AS total_bids
     FROM rfqs r
     LEFT JOIN bids b ON b.rfq_id = r.id
     GROUP BY r.id
     ORDER BY r.created_at DESC`
  );
  return rows.map((rfq) => ({ ...rfq, status: getStatus(rfq) }));
}

export async function getRfq(id) {
  const { rows } = await pool.query('SELECT * FROM rfqs WHERE id = $1', [id]);
  if (rows.length === 0) throw httpError(404, 'RFQ not found');

  const rankings = await getRanking(pool, id);
  const logs = await pool.query('SELECT * FROM activity_logs WHERE rfq_id = $1 ORDER BY id DESC', [id]);
  return { ...rows[0], status: getStatus(rows[0]), rankings, logs: logs.rows };
}

export async function submitBid(rfqId, body) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const { rows } = await client.query('SELECT * FROM rfqs WHERE id = $1 FOR UPDATE', [rfqId]);
    const rfq = rows[0];
    if (!rfq) throw httpError(404, 'RFQ not found');

    const now = new Date();
    if (getStatus(rfq, now) !== 'ACTIVE') throw httpError(400, 'Bidding is not open for this RFQ');

    const carrier = body.carrierName?.trim();
    if (!carrier) throw httpError(400, 'Carrier name is required');
    const total = Number(body.freightCharges) + Number(body.originCharges) + Number(body.destinationCharges);
    const before = await getRanking(client, rfqId);
    const previous = before.find((bid) => bid.carrier_name.toLowerCase() === carrier?.toLowerCase());
    if (previous && total >= previous.total_amount) {
      throw httpError(400, `New bid must be lower than your current bid of ${previous.total_amount}`);
    }

    const inserted = await client.query(
      `INSERT INTO bids (rfq_id, carrier_name, freight_charges, origin_charges, destination_charges,
                         transit_time_days, quote_valid_until, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [rfqId, carrier, body.freightCharges, body.originCharges, body.destinationCharges,
       body.transitTimeDays, body.quoteValidUntil, now]
    );
    const bid = inserted.rows[0];
    const after = await getRanking(client, rfqId);
    const { rank } = after.find((b) => b.id === bid.id);
    await addLog(client, rfqId, 'BID_SUBMITTED', `${carrier} bid ${bid.total_amount} and is now ${rank}`);

    const reason = getExtensionReason(rfq, now, before, after, carrier);
    let extendedTo = null;
    if (reason && rfq.bid_close_time < rfq.forced_close_time) {
      extendedTo = new Date(Math.min(rfq.bid_close_time.getTime() + rfq.extension_minutes * MINUTE, rfq.forced_close_time.getTime()));
      await client.query('UPDATE rfqs SET bid_close_time = $1 WHERE id = $2', [extendedTo, rfqId]);
      await addLog(client, rfqId, 'TIME_EXTENDED', reason, rfq.bid_close_time, extendedTo);
    }

    await client.query('COMMIT');
    return { bid: { ...bid, rank }, extendedTo, reason };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
