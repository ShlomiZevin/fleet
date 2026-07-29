// Canonical fleet statuses — keys must match the CLI (fleet.mjs STATUSES).
export const STATUS = {
  standby:       { label: 'Standing by',      sub: 'idle — awaiting orders',          emoji: '🧍', color: '#5b6b7d', anim: 'breathe' },
  brainstorming: { label: 'Brainstorming',    sub: 'thinking together',               emoji: '💭', color: '#a78bfa', anim: 'think'   },
  waiting_reply: { label: 'Waiting for you',  sub: 'needs your reply',                emoji: '🙋', color: '#fb923c', anim: 'alert'   },
  implementing:  { label: 'Implementing',     sub: 'building',                        emoji: '⚙️', color: '#34d399', anim: 'work'    },
  review:        { label: 'Ready for review', sub: 'finished — review me',            emoji: '✅', color: '#22d3ee', anim: 'done'    },
  awaiting_go:   { label: 'Awaiting go',      sub: 'plan agreed — your green light',  emoji: '🎯', color: '#eab308', anim: 'alert'   },
  stuck:         { label: 'Stuck',            sub: 'hit a wall — needs a hand',       emoji: '🚧', color: '#f87171', anim: 'shake'   },
  done:          { label: 'Done',             sub: 'complete',                        emoji: '🏁', color: '#6b7280', anim: 'idle'    },
};

// attention-first ordering (used for sorting + filter-chip order)
export const STATUS_ORDER = ['waiting_reply', 'stuck', 'awaiting_go', 'review', 'implementing', 'brainstorming', 'standby', 'done'];

// statuses that mean "a human is needed"
export const NEEDS_YOU = ['waiting_reply', 'stuck', 'awaiting_go'];

// old keys → new (so existing units keep displaying correctly)
const ALIASES = { learning: 'brainstorming', blocked: 'stuck', dead: 'standby' };

export function normStatus(v) {
  const k = ALIASES[v] || v;
  return STATUS[k] ? k : 'standby';
}

// A unit is exactly the status it reported — no auto "silent"/dead.
export function effectiveStatus(s) {
  return normStatus(s.status);
}

export function meta(key) {
  return STATUS[normStatus(key)] || STATUS.standby;
}

// The "speaking bubble" text — always the FRESHEST signal so it never goes stale:
// idle units show nothing (their status sub speaks); otherwise the newer of
// the explicit --task or the most recent logged note wins.
export function bubbleFor(session, key = effectiveStatus(session)) {
  if (key === 'standby' || key === 'done') return '';
  const task = session.task || '';
  const taskAt = session.taskAt || 0;
  const notes = (session.history || []).filter((h) => h.kind === 'note');
  const last = notes.length ? notes[notes.length - 1] : null;
  if (last && (last.ts || 0) > taskAt) return last.text;
  return task;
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
