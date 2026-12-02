import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { api } from '../api';
import { STATUS_LABELS, formatAmount, formatDateTime } from '../utils';

export default function AuctionList() {
  const [rfqs, setRfqs] = useState([]);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    const load = () => api.listRfqs().then(setRfqs).catch((err) => setError(err.message));
    load();
    const timer = setInterval(load, 10000);
    return () => clearInterval(timer);
  }, []);

  return (
    <>
      <h1>Auctions</h1>
      <p className="muted">Click an auction to view rankings or submit a quote.</p>
      {error && <p className="error">{error}</p>}
      <table>
        <thead>
          <tr>
            <th>RFQ</th>
            <th>Lowest Bid</th>
            <th>Bids</th>
            <th>Current Bid Close</th>
            <th>Forced Close</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {rfqs.map((rfq) => (
            <tr key={rfq.id} className="clickable" onClick={() => navigate(`/auctions/${rfq.id}`)}>
              <td>
                <strong>{rfq.name}</strong>
                <div className="muted">{rfq.reference_id}</div>
              </td>
              <td>{formatAmount(rfq.lowest_bid)}</td>
              <td>{rfq.total_bids}</td>
              <td>
                {formatDateTime(rfq.bid_close_time)}
                {rfq.bid_close_time !== rfq.original_bid_close_time && <div className="muted">Extended</div>}
              </td>
              <td>{formatDateTime(rfq.forced_close_time)}</td>
              <td><span className={`badge ${rfq.status.toLowerCase()}`}>{STATUS_LABELS[rfq.status]}</span></td>
            </tr>
          ))}
          {rfqs.length === 0 && (
            <tr><td colSpan="6" className="muted">No auctions yet. Create one from the sidebar.</td></tr>
          )}
        </tbody>
      </table>
    </>
  );
}
