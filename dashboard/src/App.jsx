import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { watchSessions, watchNotes } from './firebase.js';
import { STATUS, effectiveStatus, meta, STATUS_ORDER, NEEDS_YOU } from './statuses.js';
import AgentUnit from './components/AgentUnit.jsx';
import Soldier from './components/Soldier.jsx';
import DetailPanel from './components/DetailPanel.jsx';
import PromptsModal from './components/PromptsModal.jsx';
import CommanderLog from './components/CommanderLog.jsx';
import SearchResults from './components/SearchResults.jsx';
import { searchUnits } from './search.js';
import { playStatusSound, primeAudio } from './sound.js';

export default function App() {
  const [sessions, setSessions] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState('army');            // 'army' | 'squads' | 'status'
  const [armyFilter, setArmyFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState(null); // exact status key or null
  const [query, setQuery] = useState('');
  const [promptsOpen, setPromptsOpen] = useState(false);
  const [logOpen, setLogOpen] = useState(false);
  const [notes, setNotes] = useState([]);
  const [theme, setTheme] = useState(() => localStorage.getItem('fleet-theme') || 'dark');
  const [soundOn, setSoundOn] = useState(() => localStorage.getItem('fleet-sound') !== 'off');
  const [, forceTick] = useState(0);
  const prevStatus = useRef(new Map());
  const soundInited = useRef(false);

  useEffect(() => watchSessions((rows) => { setSessions(rows); setLoading(false); }), []);
  useEffect(() => watchNotes(setNotes), []);
  useEffect(() => { const t = setInterval(() => forceTick((n) => n + 1), 20000); return () => clearInterval(t); }, []);
  useEffect(() => { document.documentElement.dataset.theme = theme; localStorage.setItem('fleet-theme', theme); }, [theme]);
  useEffect(() => { localStorage.setItem('fleet-sound', soundOn ? 'on' : 'off'); }, [soundOn]);
  // unlock audio on first interaction (browsers block autoplay until a gesture)
  useEffect(() => { const h = () => primeAudio(); window.addEventListener('pointerdown', h, { once: true }); return () => window.removeEventListener('pointerdown', h); }, []);

  const active = useMemo(() => sessions.filter((s) => !s.archived), [sessions]);

  // chime when a unit changes status (distinct tone per status)
  useEffect(() => {
    const prev = prevStatus.current;
    const next = new Map();
    const fired = [];
    for (const s of active) {
      const st = effectiveStatus(s);
      next.set(s.id, st);
      if (soundInited.current && prev.has(s.id) && prev.get(s.id) !== st) fired.push(st);
    }
    prevStatus.current = next;
    if (!soundInited.current) { soundInited.current = true; return; } // skip initial load
    if (!soundOn || !fired.length) return;
    const priority = ['stuck', 'waiting_reply', 'awaiting_go', 'review', 'done', 'implementing', 'brainstorming', 'standby'];
    fired.sort((a, b) => priority.indexOf(a) - priority.indexOf(b));
    playStatusSound(fired[0]);
    if (fired.length > 1) setTimeout(() => playStatusSound(fired[1]), 340);
  }, [active, soundOn]);
  const armies = useMemo(() => [...new Set(active.map((s) => s.army || 'unassigned'))].sort(), [active]);
  const selectedLive = selected ? active.find((s) => s.id === selected.id) || null : null;

  // army + search scope (the numbers on the status chips reflect this scope)
  const scoped = useMemo(() => {
    if (armyFilter === 'all') return active;
    return active.filter((s) => (s.army || 'unassigned') === armyFilter);
  }, [active, armyFilter]);

  // ranked keyword search across the whole record (name/task/summary/report/task-trail)
  const results = useMemo(() => (query.trim() ? searchUnits(active, query) : null), [active, query]);

  // ONE list rules all: count per canonical status over the current scope
  const counts = useMemo(() => {
    const c = {};
    for (const s of scoped) { const k = effectiveStatus(s); c[k] = (c[k] || 0) + 1; }
    return c;
  }, [scoped]);

  const filtered = useMemo(
    () => (statusFilter ? scoped.filter((s) => effectiveStatus(s) === statusFilter) : scoped),
    [scoped, statusFilter]
  );

  const toggleStatus = (key) => setStatusFilter((cur) => (cur === key ? null : key));

  return (
    <div className="app">
      <div className="bg-grid" aria-hidden />

      <header className="topbar topbar--flex">
        <div className="brand">
          <span className="brand__mark">◆</span>
          <div>
            <h1>Fleet Command</h1>
            <p>your agent army, live</p>
          </div>
        </div>

        <div className="controls">
          <div className="searchbox">
            <input className="search" placeholder="search units & history…" value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Escape') setQuery(''); }} />
            {query && <button className="search__clear" title="Clear search (Esc)" onClick={() => setQuery('')}>✕</button>}
          </div>
          <div className="seg">
            <button className={view === 'army' ? 'on' : ''} onClick={() => setView('army')}>🎖 Army</button>
            <button className={view === 'squads' ? 'on' : ''} onClick={() => setView('squads')}>Squads</button>
            <button className={view === 'status' ? 'on' : ''} onClick={() => setView('status')}>Status</button>
          </div>
          <button className="iconbtn" title={soundOn ? 'Sounds on' : 'Sounds off'} onClick={() => { primeAudio(); setSoundOn((s) => !s); }}>
            {soundOn ? '🔊' : '🔇'}
          </button>
          <button className="iconbtn" title="Toggle theme" onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}>
            {theme === 'dark' ? '☀️' : '🌙'}
          </button>
          <button className="btn logbtn" title="Commander's Log" onClick={() => setLogOpen(true)}>
            🎖 Log{notes.filter((n) => !n.done).length > 0 && <span className="logbtn__n">{notes.filter((n) => !n.done).length}</span>}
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
          const needs = active.filter((s) => (s.army || 'unassigned') === a && NEEDS_YOU.includes(effectiveStatus(s))).length;
          return (
            <button key={a} className={`atab ${armyFilter === a ? 'on' : ''}`} onClick={() => setArmyFilter(a)}>
              <span className="atab__flag">🚩</span> {a} <span className="atab__n">{n}</span>
              {needs > 0 && <span className="atab__alert">{needs}</span>}
            </button>
          );
        })}
      </div>

      {/* status filter bar — the single source of truth for statuses */}
      <div className="statusbar">
        <button className={`schip schip--all ${!statusFilter ? 'on' : ''}`} onClick={() => setStatusFilter(null)}>
          All <span className="schip__n">{scoped.length}</span>
        </button>
        {STATUS_ORDER.filter((k) => counts[k]).map((k) => {
          const m = STATUS[k];
          const attn = NEEDS_YOU.includes(k);
          return (
            <button key={k}
              className={`schip ${statusFilter === k ? 'on' : ''} ${attn ? 'schip--attn' : ''}`}
              style={{ '--c': m.color }}
              onClick={() => toggleStatus(k)}>
              <span className="schip__dot" />{m.emoji} {m.label}
              <span className="schip__n">{counts[k]}</span>
            </button>
          );
        })}
      </div>

      <main className={`deck ${view === 'army' && !results ? 'deck--army' : ''}`}>
        {loading && <div className="empty">Linking to fleet…</div>}

        {!loading && results && (
          results.length
            ? <SearchResults results={results} query={query} selectedId={selectedLive?.id} onPick={setSelected} onClear={() => setQuery('')} />
            : <div className="empty"><div className="empty__big">No matches for “{query.trim()}”</div><p>Try fewer or different words.</p></div>
        )}

        {!loading && !results && !filtered.length && (
          <div className="empty">
            <div className="empty__big">No units here</div>
            <p>Hit <b>➕ Enlist</b> and paste the prompt into a session to make it report in.</p>
          </div>
        )}
        {!loading && !results && filtered.length > 0 && (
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
      <AnimatePresence>
        {logOpen && <CommanderLog key="log" notes={notes} onClose={() => setLogOpen(false)} />}
      </AnimatePresence>
    </div>
  );
}

/* ---------- ARMY (soldier gathering) view ---------- */
function ArmyView({ units, selectedId, onPick }) {
  const camps = new Map();
  for (const s of units) {
    const a = s.army || 'unassigned';
    if (!camps.has(a)) camps.set(a, []);
    camps.get(a).push(s);
  }
  // most recently active first — so whoever just replied/updated sits at the front
  for (const arr of camps.values()) {
    arr.sort((a, b) => (b.lastHeartbeat || 0) - (a.lastHeartbeat || 0));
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
