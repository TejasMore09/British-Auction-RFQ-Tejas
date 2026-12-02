import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { api } from '../api';
import { STATUS_LABELS, TRIGGER_LABELS, formatAmount, formatDate, formatDateTime, formatTime, timeLeft } from '../utils';

const emptyBid = {
  carrierName: '',
  freightCharges: '',
  originCharges: '',
  destinationCharges: '',
  transitTimeDays: '',
  quoteValidUntil: '',
};

export default function AuctionDetails() {
  const { id } = useParams();
  const [rfq, setRfq] = useState(null);
  const [error, setError] = useState('');
  const [bid, setBid] = useState(emptyBid);
  const [message, setMessage] = useState(null);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const load = () => api.getRfq(id).then(setRfq).catch((err) => setError(err.message));
    load();
    const poll = setInterval(load, 5000);
    const clock = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      clearInterval(poll);
      clearInterval(clock);
    };
  }, [id]);

  const updateBid = (e) => setBid({ ...bid, [e.target.name]: e.target.value });

  async function handleBid(e) {
    e.preventDefault();
    try {
      const result = await api.submitBid(id, bid);
      let text = `Quote submitted. Your rank is ${result.bid.rank}.`;
      if (result.extendedTo) text += ` Auction extended to ${formatTime(result.extendedTo)}.`;
      setMessage({ type: 'success', text });
      setBid({ ...emptyBid, carrierName: bid.carrierName });
      setRfq(await api.getRfq(id));
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    }
  }

  if (!rfq) return <p className={error ? 'error' : 'muted'}>{error || 'Loading...'}</p>;

  const total = Number(bid.freightCharges) + Number(bid.originCharges) + Number(bid.destinationCharges);
  const countdown = {
    ACTIVE: `Closes in ${timeLeft(rfq.bid_close_time, now)}`,
    UPCOMING: `Opens in ${timeLeft(rfq.bid_start_time, now)}`,
  }[rfq.status] || 'Bidding closed';

  return (
    <>
      <Link to="/auctions" className="back">← All auctions</Link>
      <div className="page-head">
        <div>
          <h1>{rfq.name}</h1>
          <p className="muted">{rfq.reference_id} · Pickup {formatDate(rfq.pickup_date)}</p>
        </div>
        <div className="head-status">
          <span className={`badge ${rfq.status.toLowerCase()}`}>{STATUS_LABELS[rfq.status]}</span>
          <strong>{countdown}</strong>
        </div>
      </div>

      <div className="stats">
        <div><span>Bid Start</span>{formatDateTime(rfq.bid_start_time)}</div>
        <div><span>Original Close</span>{formatDateTime(rfq.original_bid_close_time)}</div>
        <div><span>Current Close</span>{formatDateTime(rfq.bid_close_time)}</div>
        <div><span>Forced Close</span>{formatDateTime(rfq.forced_close_time)}</div>
        <div><span>Trigger Window (X)</span>{rfq.trigger_window_minutes} min</div>
        <div><span>Extension (Y)</span>{rfq.extension_minutes} min</div>
        <div><span>Extension Trigger</span>{TRIGGER_LABELS[rfq.trigger_type]}</div>
      </div>

      <h2>Supplier Rankings</h2>
      <table>
        <thead>
          <tr>
            <th>Rank</th>
            <th>Carrier</th>
            <th>Freight</th>
            <th>Origin</th>
            <th>Destination</th>
            <th>Total</th>
            <th>Transit</th>
            <th>Valid Until</th>
            <th>Last Bid</th>
          </tr>
        </thead>
        <tbody>
          {rfq.rankings.map((b) => (
            <tr key={b.id} className={b.rank === 'L1' ? 'l1' : ''}>
              <td><span className="rank">{b.rank}</span></td>
              <td>{b.carrier_name}</td>
              <td>{formatAmount(b.freight_charges)}</td>
              <td>{formatAmount(b.origin_charges)}</td>
              <td>{formatAmount(b.destination_charges)}</td>
              <td><strong>{formatAmount(b.total_amount)}</strong></td>
              <td>{b.transit_time_days} days</td>
              <td>{formatDate(b.quote_valid_until)}</td>
              <td>{formatTime(b.created_at)}</td>
            </tr>
          ))}
          {rfq.rankings.length === 0 && <tr><td colSpan="9" className="muted">No bids yet.</td></tr>}
        </tbody>
      </table>

      <div className="columns">
        <section className="card">
          <h2>Submit Quote</h2>
          {rfq.status === 'ACTIVE' ? (
            <form className="form" onSubmit={handleBid}>
              <label>Carrier Name<input name="carrierName" value={bid.carrierName} onChange={updateBid} required /></label>
              <div className="grid">
                <label>Freight Charges (₹)<input type="number" min="0" step="0.01" name="freightCharges" value={bid.freightCharges} onChange={updateBid} required /></label>
                <label>Origin Charges (₹)<input type="number" min="0" step="0.01" name="originCharges" value={bid.originCharges} onChange={updateBid} required /></label>
                <label>Destination Charges (₹)<input type="number" min="0" step="0.01" name="destinationCharges" value={bid.destinationCharges} onChange={updateBid} required /></label>
                <label>Transit Time (days)<input type="number" min="1" name="transitTimeDays" value={bid.transitTimeDays} onChange={updateBid} required /></label>
              </div>
              <label>Quote Valid Until<input type="date" name="quoteValidUntil" value={bid.quoteValidUntil} onChange={updateBid} required /></label>
              <p>Total: <strong>{formatAmount(total)}</strong></p>
              {message && <p className={message.type}>{message.text}</p>}
              <button>Submit Quote</button>
            </form>
          ) : (
            <p className="muted">{rfq.status === 'UPCOMING' ? 'Bidding has not started yet.' : 'Bidding is closed for this RFQ.'}</p>
          )}
        </section>

        <section className="card">
          <h2>Activity Log</h2>
          <ul className="log">
            {rfq.logs.map((log) => (
              <li key={log.id} className={log.event_type === 'TIME_EXTENDED' ? 'extended' : ''}>
                <div className="muted">{formatTime(log.created_at)}</div>
                {log.description}
                {log.new_close_time && (
                  <div className="muted">Close time {formatTime(log.previous_close_time)} → {formatTime(log.new_close_time)}</div>
                )}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
