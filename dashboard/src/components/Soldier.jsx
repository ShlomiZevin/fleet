import React from 'react';
import { motion } from 'framer-motion';
import { meta, effectiveStatus, relShort, NEEDS_YOU, bubbleFor } from '../statuses.js';
import { approveSession } from '../firebase.js';

// A single "soldier" standing in the army formation, with a floating
// "currently working on" speech bubble above its head.
export default function Soldier({ session, index = 0, onClick, selected }) {
  const key = effectiveStatus(session);
  const m = meta(key);
  const needsYou = NEEDS_YOU.includes(key);
  const active = key === 'implementing' || key === 'brainstorming';
  const dead = key === 'dead';
  const delay = (index % 7) * 0.18; // stagger idle bob so they feel alive, not synced
  // freshest signal (task or latest note) — never a stale bubble; empty when idle
  const task = bubbleFor(session, key);

  return (
    <motion.button
      layout
      layoutId={`sol-${session.id}`}
      onClick={() => onClick(session)}
      className={`sol sol--${m.anim} ${needsYou ? 'sol--needs' : ''} ${dead ? 'sol--dead' : ''} ${selected ? 'sol--sel' : ''}`}
      style={{ '--c': m.color }}
      initial={{ opacity: 0, y: 18, scale: 0.5 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.4 }}
      whileHover={{ y: -6, scale: 1.06 }}
      transition={{ type: 'spring', stiffness: 300, damping: 20 }}
      title={`${session.displayName} · ${m.label}${task ? '\n' + task : ''}`}
    >
      {/* floating task bubble — always visible, regardless of state */}
      {task && (
        <span className="sol__say" style={{ animationDelay: `${delay}s` }}>
          <span className="sol__say-dot" style={{ background: m.color }} />
          <span className="sol__say-text">{task}</span>
        </span>
      )}

      <span className="sol__body" style={{ animationDelay: `${delay}s` }}>
        <span className="sol__av">
          <span className="sol__emoji">{session.emoji || '🤖'}</span>
          {active && <span className="sol__spark" aria-hidden><i /><i /><i /></span>}
          {needsYou && <span className="sol__badge">{key === 'stuck' ? '✕' : key === 'awaiting_go' ? '▶' : '!'}</span>}
          {key === 'review' && <span className="sol__badge sol__badge--ok">✓</span>}
          <span className="sol__ago" title="last active">{relShort(session.lastHeartbeat)}</span>
        </span>
      </span>
      <span className="sol__shadow" aria-hidden />
      <span className="sol__name">{session.displayName || session.id}</span>
      <span className="sol__state" style={{ color: m.color }}>
        <span className="sol__state-dot" />{m.emoji} {m.label}
      </span>
      {key === 'review' && (
        <span className="approve-pill" role="button" tabIndex={0} title="Approve → standby"
          onClick={(e) => { e.stopPropagation(); approveSession(session); }}
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.stopPropagation(); e.preventDefault(); approveSession(session); } }}>
          ✔ Approve
        </span>
      )}
    </motion.button>
  );
}
