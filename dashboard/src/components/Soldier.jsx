import React from 'react';
import { motion } from 'framer-motion';
import { meta, effectiveStatus } from '../statuses.js';

// A single "soldier" standing in the army formation.
export default function Soldier({ session, index = 0, onClick, selected }) {
  const key = effectiveStatus(session);
  const m = meta(key);
  const needsYou = key === 'waiting_reply' || key === 'blocked';
  const active = key === 'implementing' || key === 'learning';
  const dead = key === 'dead';
  const delay = (index % 7) * 0.18; // stagger idle bob so they feel alive, not synced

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
      title={`${session.displayName} · ${m.label}${session.task ? ' · ' + session.task : ''}`}
    >
      {needsYou && <span className="sol__bubble">{key === 'blocked' ? '✕' : '!'}</span>}
      {key === 'review' && <span className="sol__bubble sol__bubble--ok">✓</span>}

      <span className="sol__body" style={{ animationDelay: `${delay}s` }}>
        <span className="sol__av">
          <span className="sol__emoji">{session.emoji || '🤖'}</span>
          {active && <span className="sol__spark" aria-hidden><i /><i /><i /></span>}
        </span>
      </span>
      <span className="sol__shadow" aria-hidden />
      <span className="sol__tag">{session.displayName || session.id}</span>
    </motion.button>
  );
}
