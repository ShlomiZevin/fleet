import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { watchSessions } from './firebase.js';
import { effectiveStatus, meta, STATUS_ORDER } from './statuses.js';
import AgentUnit from './components/AgentUnit.jsx';
import Soldier from './components/Soldier.jsx';
import DetailPanel from './components/DetailPanel.jsx';
import PromptsModal from './components/PromptsModal.jsx';

// which effective-statuses each stat tile represents (for click-to-filter)
const STAT_MATCH = {
  total: null,
  needs: ['waiting_reply', 'blocked'],
  working: ['implementing', 'learning'],
  review: ['review'],
  silent: ['dead'],
};

export default function App() {
  const [sessions, setSessions] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState('army');        // 'army' | 'squads' | 'status'
  const [armyFilter, setArmyFilter] = useState('all');
  const [statFilter, setStatFilter] = useState(null); // key of STAT_MATCH or null
  const [query, setQuery] = useState('');
  const [promptsOpen, setPromptsOpen] = useState(false);
  const [theme, setTheme] = useState(() => localStorage.getItem('fleet-theme') || 'dark');
  const [, forceTick] = useState(0);

  useEffect(() => watchSessions((rows) => { setSessions(rows); setLoading(false); }), []);
  useEffect(() => { const t = setInterval(() => forceTick((n) => n + 1), 20000); return () => clearInterval(t); }, []);
  useEffect(() => { document.documentElement.dataset.theme = theme; localStorage.setItem('fleet-theme', theme); }, [theme]);

  const active = useMemo(() => sessions.filter((s) => !s.archived), [sessions]);
  const armies = useMemo(() => [...new Set(active.map((s) => s.army || 'unassigned'))].sort(), [active]);
  const selectedLive = selected ? active.find((s) => s.id === selected.id) || null : null;

  const scoped = useMemo(() => {
    let list = active;
    if (armyFilter !== 'all') list = list.filter((s) => (s.army || 'unassigned') === armyFilter);
    const q = query.trim().toLowerCase();
    if (q) list = list.filter((s) => [s.displayName, s.project, s.task, s.id, s.army].filter(Boolean).join(' ').toLowerCase().includes(q));
    return list;
  }, [active, armyFilter, query]);

  // stats computed on army+search scope (before the stat click-filter)
  const stats = useMemo(() => {
    const c = { total: scoped.length, needs: 0, working: 0, review: 0, silent: 0 };
    for (const s of scoped) {
      const k = effectiveStatus(s);
      if (k === 'waiting_reply' || k === 'blocked') c.needs++;
      else if (k === 'implementing' || k === 'learning') c.working++;
      else if (k === 'review') c.review++;
      else if (k === 'dead') c.silent++;
    }
    return c;
  }, [scoped]);

  const filtered = useMemo(() => {
    const match = statFilter && STAT_MATCH[statFilter];
    if (!match) return scoped;
    return scoped.filter((s) => match.includes(effectiveStatus(s)));
  }, [scoped, statFilter]);

  const toggleStat = (key) => setStatFilter((cur) => (cur === key || key === 'total' ? null : key));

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
          <Stat n={stats.total} label="units" tone="base" active={!statFilter} onClick={() => toggleStat('total')} />
          <Stat n={stats.needs} label="need you" tone="alert" pulse={stats.needs > 0} active={statFilter === 'needs'} onClick={() => toggleStat('needs')} />
          <Stat n={stats.working} label="working" tone="go" active={statFilter === 'working'} onClick={() => toggleStat('working')} />
          <Stat n={stats.review} label="to review" tone="cyan" active={statFilter === 'review'} onClick={() => toggleStat('review')} />
          <Stat n={stats.silent} label="silent" tone="mute" active={statFilter === 'silent'} onClick={() => toggleStat('silent')} />
        </div>

        <div className="controls">
          <input className="search" placeholder="search units…" value={query} onChange={(e) => setQuery(e.target.value)} />
          <div className="seg">
            <button className={view === 'army' ? 'on' : ''} onClick={() => setView('army')}>🎖 Army</button>
            <button className={view === 'squads' ? 'on' : ''} onClick={() => setView('squads')}>Squads</button>
            <button className={view === 'status' ? 'on' : ''} onClick={() => setView('status')}>Status</button>
          </div>
          <button className="iconbtn" title="Toggle theme" onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}>
            {theme === 'dark' ? '☀️' : '🌙'}
          </button>
          <button className="btn btn--accent enlistbtn" onClick={() => setPromptsOpen(true)}>➕ Enlist</button>
        </div>
      </header>

      {/* army selector bar */}
      <div className="armybar">
        <button className={`atab ${armyFilter === 'all' ? 'on' : ''}`} onClick={() => setArmyFilter('all')}>
          <span className="atab__flag">🌐</span> All armies <span className="atab__n">{active.length}</span>
        </button>
        {armies.map((a) => {
          const n = active.filter((s) => (s.army || 'unassigned') === a).length;
          const needs = active.filter((s) => (s.army || 'unassigned') === a && ['waiting_reply', 'blocked'].includes(effectiveStatus(s))).length;
          return (
            <button key={a} className={`atab ${armyFilter === a ? 'on' : ''}`} onClick={() => setArmyFilter(a)}>
              <span className="atab__flag">🚩</span> {a} <span className="atab__n">{n}</span>
              {needs > 0 && <span className="atab__alert">{needs}</span>}
            </button>
          );
        })}
      </div>

      <main className={`deck ${view === 'army' ? 'deck--army' : ''}`}>
        {loading && <div className="empty">Linking to fleet…</div>}
        {!loading && !filtered.length && (
          <div className="empty">
            <div className="empty__big">No units here</div>
            <p>Hit <b>➕ Enlist</b> and paste the prompt into a session to make it report in.</p>
          </div>
        )}
        {!loading && filtered.length > 0 && (
          view === 'army'
            ? <ArmyView units={filtered} selectedId={selectedLive?.id} onPick={setSelected} />
            : <GroupedView units={filtered} groupBy={view === 'squads' ? 'project' : 'status'} selectedId={selectedLive?.id} onPick={setSelected} />
        )}
      </main>

      <AnimatePresence>
        {selectedLive && <DetailPanel key="panel" session={selectedLive} onClose={() => setSelected(null)} />}
      </AnimatePresence>
      <AnimatePresence>
        {promptsOpen && <PromptsModal key="prompts" armies={armies} onClose={() => setPromptsOpen(false)} />}
      </AnimatePresence>
    </div>
  );
}

/* ---------- ARMY (soldier gathering) view ---------- */
function ArmyView({ units, selectedId, onPick }) {
  // group into camps by army
  const camps = new Map();
  for (const s of units) {
    const a = s.army || 'unassigned';
    if (!camps.has(a)) camps.set(a, []);
    camps.get(a).push(s);
  }
  for (const arr of camps.values()) {
    arr.sort((a, b) => STATUS_ORDER.indexOf(effectiveStatus(a)) - STATUS_ORDER.indexOf(effectiveStatus(b)));
  }
  return (
    <>
      {[...camps.entries()].map(([army, soldiers]) => (
        <motion.section layout key={army} className="camp"
          initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          <div className="camp__banner">
            <span className="camp__flag">🚩</span>
            <span className="camp__name">{army}</span>
            <span className="camp__count">{soldiers.length} troops</span>
          </div>
          <div className="field">
            <div className="field__ground" aria-hidden />
            <AnimatePresence>
              {soldiers.map((s, i) => (
                <Soldier key={s.id} session={s} index={i} onClick={onPick} selected={selectedId === s.id} />
              ))}
            </AnimatePresence>
          </div>
        </motion.section>
      ))}
    </>
  );
}

/* ---------- squads / status card view ---------- */
function GroupedView({ units, groupBy, selectedId, onPick }) {
  const map = new Map();
  const keyFn = groupBy === 'project' ? (s) => s.project || 'unassigned' : (s) => effectiveStatus(s);
  for (const s of units) {
    const k = keyFn(s);
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(s);
  }
  for (const arr of map.values()) {
    arr.sort((a, b) => STATUS_ORDER.indexOf(effectiveStatus(a)) - STATUS_ORDER.indexOf(effectiveStatus(b)));
  }
  let entries = [...map.entries()];
  if (groupBy === 'status') entries.sort((a, b) => STATUS_ORDER.indexOf(a[0]) - STATUS_ORDER.indexOf(b[0]));
  else entries.sort((a, b) => b[1].length - a[1].length);

  return (
    <>
      {entries.map(([key, list]) => (
        <motion.section layout key={key} className="squad"
          initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          <div className="squad__head">
            <span className="squad__name">
              {groupBy === 'status' ? <>{meta(key).emoji} {meta(key).label}</> : <>🛰 {key}</>}
            </span>
            <span className="squad__count">{list.length}</span>
          </div>
          <div className="squad__units">
            <AnimatePresence>
              {list.map((s) => (
                <AgentUnit key={s.id} session={s} onClick={onPick} selected={selectedId === s.id} />
              ))}
            </AnimatePresence>
          </div>
        </motion.section>
      ))}
    </>
  );
}

function Stat({ n, label, tone, pulse, active, onClick }) {
  return (
    <button className={`stat stat--${tone} ${pulse ? 'stat--pulse' : ''} ${active ? 'stat--on' : ''}`} onClick={onClick}>
      <span className="stat__n">{n}</span>
      <span className="stat__l">{label}</span>
    </button>
  );
}
