import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { addNote, setNoteDone, deleteNote } from '../firebase.js';

// The commander's private board — quick notes / orders to self. Gamified war-room log.
export default function CommanderLog({ notes, onClose }) {
  const [text, setText] = useState('');

  const pending = notes.filter((n) => !n.done).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
  const done = notes.filter((n) => n.done).sort((a, b) => (b.doneAt || 0) - (a.doneAt || 0));
  const total = notes.length;

  const add = () => { const t = text.trim(); if (t) { addNote(t); setText(''); } };

  return (
    <AnimatePresence>
      <motion.div className="panel-scrim" onClick={onClose}
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
        <motion.aside className="panel log" onClick={(e) => e.stopPropagation()}
          initial={{ x: 460 }} animate={{ x: 0 }} exit={{ x: 460 }}
          transition={{ type: 'spring', stiffness: 300, damping: 32 }}>
          <button className="panel__close" onClick={onClose}>✕</button>

          <header className="log__head">
            <span className="log__badge">🎖</span>
            <div>
              <h2>Commander's Log</h2>
              <p>orders &amp; notes to self</p>
            </div>
          </header>

          <div className="log__add">
            <input autoFocus value={text} placeholder="New order…"
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') add(); }} />
            <button className="log__addbtn" onClick={add} disabled={!text.trim()}>＋</button>
          </div>

          <div className="log__stat">
            <span><b>{pending.length}</b> pending</span>
            <span><b>{done.length}</b> done</span>
          </div>

          {total > 0 && pending.length === 0 && (
            <div className="log__clear">🎖 All orders cleared, Commander.</div>
          )}

          <ul className="log__list">
            <AnimatePresence initial={false}>
              {pending.map((n) => (
                <motion.li key={n.id} className="lognote" layout
                  initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
                  <button className="lognote__check" title="Mark done" onClick={() => setNoteDone(n.id, true)} />
                  <span className="lognote__text">{n.text}</span>
                  <button className="lognote__del" title="Delete" onClick={() => deleteNote(n.id)}>✕</button>
                </motion.li>
              ))}
            </AnimatePresence>
            {total === 0 && <li className="log__empty">No orders yet. Jot your first one above. 🫡</li>}
          </ul>

          {done.length > 0 && (
            <details className="log__done">
              <summary>Completed ({done.length})</summary>
              <ul className="log__list">
                {done.map((n) => (
                  <li key={n.id} className="lognote lognote--done">
                    <button className="lognote__check lognote__check--on" title="Undo" onClick={() => setNoteDone(n.id, false)}>✓</button>
                    <span className="lognote__text">{n.text}</span>
                    <button className="lognote__del" title="Delete" onClick={() => deleteNote(n.id)}>✕</button>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </motion.aside>
      </motion.div>
    </AnimatePresence>
  );
}
