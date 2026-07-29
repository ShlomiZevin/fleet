import React from 'react';
import { motion } from 'framer-motion';
import { meta, effectiveStatus, relTime, NEEDS_YOU, bubbleFor } from '../statuses.js';
import { approveSession } from '../firebase.js';

export default function AgentUnit({ session, onClick, selected }) {
  const key = effectiveStatus(session);
  const m = meta(key);
  const needsYou = NEEDS_YOU.includes(key);
  const active = key === 'implementing' || key === 'brainstorming';

  return (
    <motion.button
      layout
      layoutId={`unit-${session.id}`}
      onClick={() => onClick(session)}
      className={`unit anim-${m.anim} ${needsYou ? 'unit--needs' : ''} ${selected ? 'unit--sel' : ''}`}
      style={{ '--c': m.color }}
      initial={{ opacity: 0, scale: 0.6, y: 12 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.6 }}
      whileHover={{ y: -4 }}
      transition={{ type: 'spring', stiffness: 320, damping: 24 }}
      title={session.task || m.label}
    >
      {needsYou && <span className="unit__ping" aria-hidden />}

      <div className="unit__avatar">
        <span className="unit__emoji">{session.emoji || '🤖'}</span>
        <span className="unit__ring" aria-hidden />
        {active && (
          <span className="unit__dots" aria-hidden>
            <i /><i /><i />
          </span>
        )}
      </div>

      <div className="unit__name">{session.displayName || session.id}</div>

      <div className="unit__status" style={{ color: m.color }}>
        <span className="unit__statusdot" />
        {m.label}
      </div>

      {bubbleFor(session, key) ? <div className="unit__task">{bubbleFor(session, key)}</div> : <div className="unit__task unit__task--muted">{m.sub}</div>}

      {key === 'review' && (
        <span className="approve-pill approve-pill--full" role="button" tabIndex={0} title="Approve → standby"
          onClick={(e) => { e.stopPropagation(); approveSession(session); }}
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.stopPropagation(); e.preventDefault(); approveSession(session); } }}>
          ✔ Approve
        </span>
      )}

      <div className="unit__foot">
        <span className="unit__beat">{relTime(session.lastHeartbeat)}</span>
      </div>
    </motion.button>
  );
}
