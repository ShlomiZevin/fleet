// Canonical fleet statuses — keys must match the CLI (fleet.mjs STATUSES).
export const STATUS = {
  standby:       { label: 'Standing by',        sub: 'awaiting orders',        emoji: '🧍', color: '#5b6b7d', anim: 'breathe' },
  learning:      { label: 'Learning',           sub: 'researching',            emoji: '📚', color: '#a78bfa', anim: 'think'   },
  implementing:  { label: 'Implementing',       sub: 'building',               emoji: '⚙️', color: '#34d399', anim: 'work'    },
  waiting_reply: { label: 'Waiting for you',    sub: 'needs your reply',       emoji: '🙋', color: '#fb923c', anim: 'alert'   },
  review:        { label: 'Ready for review',   sub: 'finished — review me',   emoji: '✅', color: '#22d3ee', anim: 'done'    },
  blocked:       { label: 'Blocked',            sub: 'stuck',                  emoji: '⛔', color: '#f87171', anim: 'shake'   },
  done:          { label: 'Done',               sub: 'complete',               emoji: '🏁', color: '#6b7280', anim: 'idle'    },
};

export const STATUS_ORDER = ['waiting_reply', 'review', 'blocked', 'implementing', 'learning', 'standby', 'done'];

// A unit is exactly the status it reported — no auto "silent"/dead.
// Sessions can sit on standby for days awaiting orders; that's normal, not dead.
export function effectiveStatus(s) {
  return STATUS[s.status] ? s.status : 'standby';
}

export function meta(key) {
  return STATUS[key] || STATUS.standby;
}

export function relTime(ts) {
  if (!ts) return '—';
  const s = Math.floor((Date.now() - ts) / 1000);
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  return `${d}d ago`;
}

// compact form for the soldier's "last active" badge
export function relShort(ts) {
  if (!ts) return '—';
  const s = Math.floor((Date.now() - ts) / 1000);
  if (s < 60) return 'now';
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h`;
  const d = Math.floor(h / 24);
  return `${d}d`;
}
