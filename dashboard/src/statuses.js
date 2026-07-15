// Canonical fleet statuses — keys must match the CLI (fleet.mjs STATUSES).
export const STATUS = {
  standby:       { label: 'Standing by',        sub: 'awaiting orders',        emoji: '🧍', color: '#5b6b7d', anim: 'breathe' },
  learning:      { label: 'Learning',           sub: 'researching',            emoji: '📚', color: '#a78bfa', anim: 'think'   },
  implementing:  { label: 'Implementing',       sub: 'building',               emoji: '⚙️', color: '#34d399', anim: 'work'    },
  waiting_reply: { label: 'Waiting for you',    sub: 'needs your reply',       emoji: '🙋', color: '#fb923c', anim: 'alert'   },
  review:        { label: 'Ready for review',   sub: 'finished — review me',   emoji: '✅', color: '#22d3ee', anim: 'done'    },
  blocked:       { label: 'Blocked',            sub: 'stuck',                  emoji: '⛔', color: '#f87171', anim: 'shake'   },
  done:          { label: 'Done',               sub: 'complete',               emoji: '🏁', color: '#6b7280', anim: 'idle'    },
  dead:          { label: 'Went silent',        sub: 'no signal',              emoji: '👻', color: '#4b5563', anim: 'float'   },
};

export const STATUS_ORDER = ['waiting_reply', 'review', 'blocked', 'implementing', 'learning', 'standby', 'done', 'dead'];

// Sessions that ping the fleet but haven't in a while are treated as "silent".
export const STALE_MS = 45 * 60 * 1000; // 45 min → likely forgotten / dead

export function effectiveStatus(s) {
  const beat = s.lastHeartbeat || 0;
  const silent = Date.now() - beat > STALE_MS;
  if (silent && s.status !== 'done') return 'dead';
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
