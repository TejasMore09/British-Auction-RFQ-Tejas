import { useState } from 'react';
import { useNavigate } from 'react-router';
import { api } from '../api';
import { TRIGGER_LABELS, toLocalInput } from '../utils';

function initialForm() {
  const later = (minutes) => toLocalInput(new Date(Date.now() + minutes * 60000));
  return {
    name: '',
    referenceId: '',
    bidStartTime: later(0),
    bidCloseTime: later(60),
    forcedCloseTime: later(90),
    pickupDate: later(7 * 24 * 60).slice(0, 10),
    triggerWindowMinutes: 10,
    extensionMinutes: 5,
    triggerType: 'BID_RECEIVED',
  };
}

export default function CreateRfq() {
  const [form, setForm] = useState(initialForm);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const update = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  async function handleSubmit(e) {
    e.preventDefault();
    try {
      const rfq = await api.createRfq({
        ...form,
        bidStartTime: new Date(form.bidStartTime).toISOString(),
        bidCloseTime: new Date(form.bidCloseTime).toISOString(),
        forcedCloseTime: new Date(form.forcedCloseTime).toISOString(),
        triggerWindowMinutes: Number(form.triggerWindowMinutes),
        extensionMinutes: Number(form.extensionMinutes),
      });
      navigate(`/auctions/${rfq.id}`);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <>
      <h1>Create RFQ</h1>
      <p className="muted">Set up a new reverse auction for suppliers to bid on.</p>
      <form className="card form" onSubmit={handleSubmit}>
        <h2>RFQ Details</h2>
        <div className="grid">
          <label>RFQ Name<input name="name" value={form.name} onChange={update} placeholder="Mumbai to Delhi - 10 tonnes" required /></label>
          <label>Reference ID<input name="referenceId" value={form.referenceId} onChange={update} placeholder="Auto-generated if empty" /></label>
          <label>Bid Start Time<input type="datetime-local" name="bidStartTime" value={form.bidStartTime} onChange={update} required /></label>
          <label>Bid Close Time<input type="datetime-local" name="bidCloseTime" value={form.bidCloseTime} onChange={update} required /></label>
          <label>Forced Close Time<input type="datetime-local" name="forcedCloseTime" value={form.forcedCloseTime} onChange={update} required /></label>
          <label>Pickup / Service Date<input type="date" name="pickupDate" value={form.pickupDate} onChange={update} required /></label>
        </div>

        <h2>Auction Settings</h2>
        <div className="grid">
          <label>Trigger Window (X minutes)<input type="number" min="1" name="triggerWindowMinutes" value={form.triggerWindowMinutes} onChange={update} required /></label>
          <label>Extension Duration (Y minutes)<input type="number" min="1" name="extensionMinutes" value={form.extensionMinutes} onChange={update} required /></label>
          <label>Extension Trigger
            <select name="triggerType" value={form.triggerType} onChange={update}>
              {Object.entries(TRIGGER_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
        </div>
        <p className="muted">
          If the trigger happens within the last X minutes, the bid close time is extended by Y minutes. It never goes beyond the forced close time.
        </p>

        {error && <p className="error">{error}</p>}
        <button>Create RFQ</button>
      </form>
    </>
  );
}
