const BASE_URL = import.meta.env.VITE_API_URL || '/api';

async function request(path, options = {}) {
  const res = await fetch(BASE_URL + path, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

export const api = {
  listRfqs: () => request('/rfqs'),
  getRfq: (id) => request(`/rfqs/${id}`),
  createRfq: (rfq) => request('/rfqs', { method: 'POST', body: JSON.stringify(rfq) }),
  submitBid: (id, bid) => request(`/rfqs/${id}/bids`, { method: 'POST', body: JSON.stringify(bid) }),
};
