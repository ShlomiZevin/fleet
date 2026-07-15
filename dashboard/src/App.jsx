import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { watchSessions } from './firebase.js';
import { effectiveStatus, meta, STATUS_ORDER } from './statuses.js';
import AgentUnit from './components/AgentUnit.jsx';
import DetailPanel from './components/DetailPanel.jsx';

export default function App() {
  const [sessions, setSessions] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [groupBy, setGroupBy] = useState('project'); // 'project' | 'status'
  const [query, setQuery] = useState('');
  const [, forceTick] = useState(0);

  useEffect(() => watchSessions((rows) => { setSessions(rows); setLoading(false); }), []);
  // re-render every 20s so relative times & staleness stay fresh
  useEffect(() => { const t = setInterval(() => forceTick((n) => n + 1), 20000); return () => clearInterval(t); }, []);

  const active = useMemo(() => sessions.filter((s) => !s.archived), [sessions]);

  // keep the selected panel's data live
  const selectedLive = selected ? active.find((s) => s.id === selected.id) || null : null;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return active;
    return active.filter((s) =>
      [s.displayName, s.project, s.task, s.id].filter(Boolean).join(' ').toLowerCase().includes(q));
  }, [active, query]);

  const stats = useMemo(() => {
    const c = { total: filtered.length, needs: 0, working: 0, review: 0, silent: 0 };
    for (const s of filtered) {
      const k = effectiveStatus(s);
      if (k === 'waiting_reply' || k === 'blocked') c.needs++;
      if (k === 'implementing' || k === 'learning') c.working++;
      if (k === 'review') c.review++;
      if (k === 'dead') c.silent++;
    }
    return c;
  }, [filtered]);

  const groups = useMemo(() => {
    const map = new Map();
    const keyFn = groupBy === 'project'
      ? (s) => s.project || 'unassigned'
      : (s) => effectiveStatus(s);
    for (const s of filtered) {
      const k = keyFn(s);
      if (!map.has(k)) map.set(k, []);
      map.get(k).push(s);
    }
    // sort each group: attention-first
    for (const arr of map.values()) {
      arr.sort((a, b) => STATUS_ORDER.indexOf(effectiveStatus(a)) - STATUS_ORDER.indexOf(effectiveStatus(b)));
    }
    let entries = [...map.entries()];
    if (groupBy === 'status') {
      entries.sort((a, b) => STATUS_ORDER.indexOf(a[0]) - STATUS_ORDER.indexOf(b[0]));
    } else {
      // squads with someone needing you float to the top
      const needsScore = (arr) => arr.some((s) => ['waiting_reply', 'blocked'].includes(effectiveStatus(s))) ? 0 : 1;
      entries.sort((a, b) => needsScore(a[1]) - needsScore(b[1]) || b[1].length - a[1].length);
    }
    return entries;
  }, [filtered, groupBy]);

  return (
    <div className="app">
      <div className="bg-grid" aria-hidden />

      <header className="topbar">
        <div className="brand">
          <span className="brand__mark">◆</span>
          <div>
            <h1>Fleet Command</h1>
            <p>your agent army, live</p>
          </div>
        </div>

        <div className="stats">
          <Stat n={stats.total} label="units" tone="base" />
          <Stat n={stats.needs} label="need you" tone="alert" pulse={stats.needs > 0} />
          <Stat n={stats.working} label="working" tone="go" />
          <Stat n={stats.review} label="to review" tone="cyan" />
          <Stat n={stats.silent} label="silent" tone="mute" />
        </div>

        <div className="controls">
          <input className="search" placeholder="search units…" value={query} onChange={(e) => setQuery(e.target.value)} />
          <div className="seg">
            <button className={groupBy === 'project' ? 'on' : ''} onClick={() => setGroupBy('project')}>Squads</button>
            <button className={groupBy === 'status' ? 'on' : ''} onClick={() => setGroupBy('status')}>Status</button>
          </div>
        </div>
      </header>

      <main className="deck">
        {loading && <div className="empty">Linking to fleet…</div>}
        {!loading && !filtered.length && (
          <div className="empty">
            <div className="empty__big">No units deployed</div>
            <p>Point a session at <code>FLEET_PROTOCOL.md</code> and it'll report in here.</p>
          </div>
        )}

        <AnimatePresence>
          {groups.map(([key, units]) => (
            <motion.section layout key={key} className="squad"
              initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <div className="squad__head">
                <span className="squad__name">
                  {groupBy === 'status' ? <>{meta(key).emoji} {meta(key).label}</> : <>🛰 {key}</>}
                </span>
                <span className="squad__count">{units.length}</span>
              </div>
              <div className="squad__units">
                <AnimatePresence>
                  {units.map((s) => (
                    <AgentUnit key={s.id} session={s} onClick={setSelected} selected={selectedLive?.id === s.id} />
                  ))}
                </AnimatePresence>
              </div>
            </motion.section>
          ))}
        </AnimatePresence>
      </main>

      <AnimatePresence>
        {selectedLive && <DetailPanel key="panel" session={selectedLive} onClose={() => setSelected(null)} />}
      </AnimatePresence>
    </div>
  );
}

function Stat({ n, label, tone, pulse }) {
  return (
    <div className={`stat stat--${tone} ${pulse ? 'stat--pulse' : ''}`}>
      <span className="stat__n">{n}</span>
      <span className="stat__l">{label}</span>
    </div>
  );
}
