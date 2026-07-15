import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { meta, effectiveStatus, relTime } from '../statuses.js';
import { archiveSession } from '../firebase.js';

const CLI_PATH = 'c:/workspace/fleet/fleet.mjs';

function buildHandoff(s) {
  const recent = (s.history || []).slice(-25).map((h) => `- (${h.kind}) ${h.text}`).join('\n');
  return `You are taking over the work of a previous fleet unit that is no longer active.

PREVIOUS UNIT: "${s.displayName}" [${s.id}]
PROJECT: ${s.project}   (cwd was: ${s.cwd || '—'})
LAST STATUS: ${s.status}
CURRENT TASK: ${s.task || '—'}

SHORT SUMMARY:
${s.summaryShort || '—'}

FULL SUMMARY:
${s.summaryLong || '—'}

RECENT HISTORY:
${recent || '—'}

Continue this work from where it left off. First read FLEET_PROTOCOL.md and enlist:
  node ${CLI_PATH} register --alias "${s.id}-2" --name "${s.displayName} (cont.)" --project "${s.project}" --from "${s.id}"
Then set your status and keep the summary current as you go.`;
}

export default function DetailPanel({ session, onClose }) {
  const [copied, setCopied] = useState('');
  if (!session) return null;
  const m = meta(effectiveStatus(session));
  const history = [...(session.history || [])].reverse();

  const copy = (text, tag) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(tag);
      setTimeout(() => setCopied(''), 1600);
    });
  };

  return (
    <AnimatePresence>
      <motion.div className="panel-scrim" onClick={onClose}
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
        <motion.aside className="panel" onClick={(e) => e.stopPropagation()}
          initial={{ x: 460 }} animate={{ x: 0 }} exit={{ x: 460 }}
          transition={{ type: 'spring', stiffness: 300, damping: 32 }}>

          <button className="panel__close" onClick={onClose}>✕</button>

          <header className="panel__head">
            <span className="panel__emoji" style={{ '--c': m.color }}>{session.emoji || '🤖'}</span>
            <div>
              <h2>{session.displayName || session.id}</h2>
              <div className="panel__sub">
                <span className="chip" style={{ '--c': m.color }}>{m.label}</span>
                <span className="panel__proj">{session.project}</span>
              </div>
            </div>
          </header>

          {/* TASK — the headline */}
          <div className="panel__task">
            <div className="panel__task-label">Working on</div>
            <div className="panel__task-text">{session.task || '—'}</div>
            {session.summaryShort && <div className="panel__task-sub">{session.summaryShort}</div>}
          </div>

          <div className="panel__meta panel__meta--slim">
            <div><b>Last signal</b><span>{relTime(session.lastHeartbeat)}</span></div>
            <div><b>Project</b><span>{session.project || '—'}</span></div>
            <div><b>Machine</b><span>{session.machine || '—'}</span></div>
          </div>

          {/* HISTORY — the task trail, prominent */}
          <section className="panel__sec">
            <h3>Task trail <span className="panel__count">{history.length}</span></h3>
            <ol className="timeline">
              {history.map((h, i) => (
                <li key={i} className={`tl tl--${h.kind}`}>
                  <span className="tl__dot" />
                  <div className="tl__body">
                    <div className="tl__text">{h.text}</div>
                    <div className="tl__ts">{relTime(h.ts)} · {h.kind}</div>
                  </div>
                </li>
              ))}
              {!history.length && <li className="tl tl--empty">No history yet.</li>}
            </ol>
          </section>

          {/* REATTACH — long brief tucked away, only needed when handing off */}
          <details className="panel__reattach">
            <summary>
              <span>🔗 Reattach to another session</span>
              <button className="btn btn--accent" onClick={(e) => { e.preventDefault(); copy(buildHandoff(session), 'handoff'); }}>
                {copied === 'handoff' ? '✔ Copied' : '📋 Copy takeover prompt'}
              </button>
            </summary>
            <p className="panel__hint">Paste into a fresh session to inherit this unit's full memory.</p>
            {session.summaryLong && (
              <div className="panel__brief">
                <div className="panel__brief-label">Full brief</div>
                <p className="panel__long">{session.summaryLong}</p>
              </div>
            )}
          </details>

          <footer className="panel__foot">
            <button className="btn" onClick={() => { archiveSession(session.id); onClose(); }}>🗄 Archive unit</button>
          </footer>
        </motion.aside>
      </motion.div>
    </AnimatePresence>
  );
}
