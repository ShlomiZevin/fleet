import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { meta, effectiveStatus, relTime } from '../statuses.js';

const FIELD_LABEL = { name: 'name', task: 'current task', summary: 'summary', report: 'report', trail: 'task trail', check: 'how-to-check', meta: 'project / army' };

function Highlight({ text, terms }) {
  if (!text) return null;
  const esc = terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).filter(Boolean);
  if (!esc.length) return text;
  const set = new Set(terms.map((t) => t.toLowerCase()));
  const parts = String(text).split(new RegExp(`(${esc.join('|')})`, 'ig'));
  return parts.map((p, i) => (set.has(p.toLowerCase()) ? <mark key={i} className="hl">{p}</mark> : <React.Fragment key={i}>{p}</React.Fragment>));
}

export default function SearchResults({ results, query, selectedId, onPick, onClear }) {
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return (
    <section className="searchres">
      <div className="searchres__head">
        <span>{results.length} match{results.length !== 1 ? 'es' : ''} for “{query.trim()}” · ranked by relevance</span>
        <button className="searchres__clear" onClick={onClear}>✕ Clear</button>
      </div>
      <div className="searchres__list">
        <AnimatePresence initial={false}>
          {results.map((r, i) => {
            const u = r.unit;
            const m = meta(effectiveStatus(u));
            return (
              <motion.button layout key={u.id} onClick={() => onPick(u)}
                className={`sres ${selectedId === u.id ? 'sres--sel' : ''}`} style={{ '--c': m.color }}
                initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} whileHover={{ y: -2 }}>
                <span className="sres__rank">{i + 1}</span>
                <span className="sres__emoji">{u.emoji || '🤖'}</span>
                <div className="sres__main">
                  <div className="sres__top">
                    <span className="sres__name">{u.displayName || u.id}</span>
                    <span className="sres__chip" style={{ color: m.color }}>{m.emoji} {m.label}</span>
                    <span className="sres__proj">{u.army} · {u.project}</span>
                  </div>
                  <div className="sres__snip">
                    <span className="sres__field">{FIELD_LABEL[r.field] || r.field}</span>
                    <Highlight text={r.snippet} terms={terms} />
                  </div>
                </div>
                <span className="sres__beat">{relTime(u.lastHeartbeat)}</span>
              </motion.button>
            );
          })}
        </AnimatePresence>
      </div>
    </section>
  );
}
