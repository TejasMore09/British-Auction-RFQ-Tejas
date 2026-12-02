export const STATUS_LABELS = {
  UPCOMING: 'Upcoming',
  ACTIVE: 'Active',
  CLOSED: 'Closed',
  FORCE_CLOSED: 'Force Closed',
};

export const TRIGGER_LABELS = {
  BID_RECEIVED: 'Bid received in last X minutes',
  ANY_RANK_CHANGE: 'Any supplier rank change in last X minutes',
  L1_RANK_CHANGE: 'L1 (lowest bidder) change in last X minutes',
};

export const formatDateTime = (value) =>
  new Date(value).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });

export const formatTime = (value) => new Date(value).toLocaleTimeString('en-IN');

export const formatDate = (value) =>
  new Date(`${value}T00:00`).toLocaleDateString('en-IN', { dateStyle: 'medium' });

export const formatAmount = (value) =>
  value == null ? '-' : `₹${Number(value).toLocaleString('en-IN')}`;

export function timeLeft(target, now) {
  const seconds = Math.max(0, Math.floor((new Date(target) - now) / 1000));
  const parts = [Math.floor(seconds / 3600), Math.floor((seconds % 3600) / 60), seconds % 60];
  return parts.map((n) => String(n).padStart(2, '0')).join(':');
}

export function toLocalInput(date) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}
