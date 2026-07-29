#!/usr/bin/env node
/**
 * fleet.mjs — Fleet CLI (zero dependencies, Node 18+).
 *
 * A single session (a Claude Code session anywhere, on any project / filesystem)
 * reports its state into Firestore so the Fleet dashboard can visualize the army.
 *
 * Each session writes ONLY its own document (doc id = slug of its alias), so two
 * sessions can never collide. Talks to Firestore over the plain REST API — no npm
 * install, no service account. Copy this file anywhere, or call it by absolute path:
 *
 *   node c:/workspace/fleet/fleet.mjs register --alias "aaa" --project "hotel-outreach"
 *
 * See FLEET_PROTOCOL.md for the full agent-facing protocol.
 */

import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

// ---- Config (public web config — safe to embed) ----
const PROJECT_ID = 'boostmind-b052c';
const API_KEY = 'AIzaSyB90ncysHNU-fqHfe9dEudVR2sweXQGM90';
const COLLECTION = 'fleet_sessions';
const BASE = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/${COLLECTION}`;

const STATUSES = ['standby', 'brainstorming', 'implementing', 'waiting_reply', 'review', 'awaiting_go', 'stuck', 'done'];
// back-compat: accept old keys and map them to the new ones
const STATUS_ALIASES = { learning: 'brainstorming', blocked: 'stuck', dead: 'standby' };
const POINTER = '.fleet-session.json'; // written in cwd on register

// ---------- tiny arg parser ----------
function parseArgs(argv) {
  const positional = [];
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const key = a.slice(2);
      const next = argv[i + 1];
      if (next === undefined || next.startsWith('--')) { flags[key] = true; }
      else { flags[key] = next; i++; }
    } else {
      positional.push(a);
    }
  }
  return { positional, flags };
}

function slug(s) {
  return String(s).trim().toLowerCase()
    .replace(/[^a-z0-9֐-׿]+/g, '-') // keep hebrew letters
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'session';
}

// ---------- Firestore value encoding ----------
function encodeValue(v) {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') {
    return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  }
  if (typeof v === 'string') return { stringValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(encodeValue) } };
  if (typeof v === 'object') {
    const fields = {};
    for (const [k, val] of Object.entries(v)) fields[k] = encodeValue(val);
    return { mapValue: { fields } };
  }
  return { stringValue: String(v) };
}
function encodeFields(obj) {
  const fields = {};
  for (const [k, v] of Object.entries(obj)) fields[k] = encodeValue(v);
  return fields;
}
function decodeValue(v) {
  if (!v || typeof v !== 'object') return v;
  if ('nullValue' in v) return null;
  if ('booleanValue' in v) return v.booleanValue;
  if ('integerValue' in v) return parseInt(v.integerValue, 10);
  if ('doubleValue' in v) return v.doubleValue;
  if ('stringValue' in v) return v.stringValue;
  if ('timestampValue' in v) return v.timestampValue;
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(decodeValue);
  if ('mapValue' in v) return decodeFields(v.mapValue.fields || {});
  return null;
}
function decodeFields(fields) {
  const out = {};
  for (const [k, v] of Object.entries(fields || {})) out[k] = decodeValue(v);
  return out;
}

// ---------- REST calls ----------
async function getDoc(id) {
  const res = await fetch(`${BASE}/${encodeURIComponent(id)}?key=${API_KEY}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`GET failed ${res.status}: ${await res.text()}`);
  const json = await res.json();
  return { id, ...decodeFields(json.fields) };
}
async function patchDoc(id, obj) {
  const mask = Object.keys(obj).map(k => `updateMask.fieldPaths=${encodeURIComponent(k)}`).join('&');
  const url = `${BASE}/${encodeURIComponent(id)}?key=${API_KEY}&${mask}`;
  const res = await fetch(url, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields: encodeFields(obj) }),
  });
  if (!res.ok) throw new Error(`PATCH failed ${res.status}: ${await res.text()}`);
  return decodeFields((await res.json()).fields);
}
async function listDocs() {
  const res = await fetch(`${BASE}?key=${API_KEY}&pageSize=300`);
  if (!res.ok) throw new Error(`LIST failed ${res.status}: ${await res.text()}`);
  const json = await res.json();
  return (json.documents || []).map(d => ({
    id: d.name.split('/').pop(),
    ...decodeFields(d.fields),
  }));
}
async function deleteDoc(id) {
  const res = await fetch(`${BASE}/${encodeURIComponent(id)}?key=${API_KEY}`, { method: 'DELETE' });
  if (!res.ok && res.status !== 404) throw new Error(`DELETE failed ${res.status}`);
}

// ---------- pointer (remember which doc this session is) ----------
// Pointers are namespaced by alias (.fleet-session.<id>.json) so that multiple sessions
// sharing ONE folder never collide on a single shared pointer (the old .fleet-session.json bug).
const legacyPointer = () => path.join(process.cwd(), POINTER);
const pointerFileFor = (id) => path.join(process.cwd(), `.fleet-session.${id}.json`);
const isPointerName = (f) => f.startsWith('.fleet-session') && f.endsWith('.json');

function listPointers() {
  let files = [];
  try { files = fs.readdirSync(process.cwd()); } catch { return []; }
  const byId = new Map();
  for (const f of files) {
    if (!isPointerName(f)) continue;
    try {
      const p = JSON.parse(fs.readFileSync(path.join(process.cwd(), f), 'utf8'));
      if (p?.id && !byId.has(p.id)) byId.set(p.id, { id: p.id, token: p.token || null });
    } catch { /* skip unreadable */ }
  }
  return [...byId.values()];
}

function writePointer(data) {
  try {
    fs.writeFileSync(pointerFileFor(data.id), JSON.stringify(data, null, 2));
    // migrate away a legacy shared pointer that belongs to THIS unit
    try {
      const p = JSON.parse(fs.readFileSync(legacyPointer(), 'utf8'));
      if (p?.id === data.id) fs.rmSync(legacyPointer());
    } catch { /* no legacy pointer here */ }
  } catch { /* non-fatal */ }
}

// Resolve which unit a command targets. Returns { id, token, explicit } or null.
// Never guesses when a folder holds more than one unit — it errors and asks for --alias.
function resolveSession(flags) {
  if (flags.alias) return { id: slug(flags.alias), token: null, explicit: true };
  if (process.env.FLEET_SESSION) return { id: slug(process.env.FLEET_SESSION), token: null, explicit: true };
  const ptrs = listPointers();
  if (ptrs.length === 1) return { id: ptrs[0].id, token: ptrs[0].token, explicit: false };
  if (ptrs.length > 1) {
    console.error(`✖ This folder has ${ptrs.length} units registered: ${ptrs.map((p) => p.id).join(', ')}.\n  Multiple sessions share this folder — pass --alias <name> so you update the RIGHT unit.`);
    process.exit(1);
  }
  return null;
}
function resolveId(flags) { const s = resolveSession(flags); return s ? s.id : null; }

// Refuse to mutate a unit that a DIFFERENT session now owns (stale local pointer).
async function assertOwner(sess, flags) {
  if (flags.force || sess.explicit || !sess.token) return; // explicit --alias / no token → trust caller
  const doc = await getDoc(sess.id);
  if (doc && doc.sessionToken && doc.sessionToken !== sess.token) {
    console.error(`✖ Unit "${sess.id}" is owned by another session now (its record was claimed elsewhere).\n  Your local pointer is stale. Pass --alias "${sess.id}" to override, or re-register to reclaim it.`);
    process.exit(1);
  }
}

// Resolve + ownership-guard, for every mutating command.
async function requireOwned(flags) {
  const sess = resolveSession(flags);
  if (!sess) { console.error('No session here. Run `register` first, or pass --alias <name>.'); process.exit(1); }
  await assertOwner(sess, flags);
  return sess.id;
}

const now = () => Date.now();

function pickEmoji(seed) {
  const bots = ['🤖', '🛸', '🚀', '🛰️', '👾', '🦾', '🐙', '🦉', '🐝', '🦊', '🐺', '🦅', '🐲', '⚡', '🔧', '🧠'];
  let h = 0;
  for (const c of String(seed)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return bots[h % bots.length];
}

// ---------- history helper ----------
async function appendHistory(id, text, kind = 'note') {
  const doc = await getDoc(id);
  const history = Array.isArray(doc?.history) ? doc.history : [];
  history.push({ ts: now(), text: String(text), kind });
  // keep last 200 entries to stay well under doc size limits
  const trimmed = history.slice(-200);
  return trimmed;
}

// ---------- commands ----------
async function cmdRegister(flags) {
  const alias = flags.alias || flags.name;
  if (!alias) { console.error('register needs --alias "short-name"'); process.exit(1); }
  const id = slug(alias);
  const existing = await getDoc(id);
  // keep this session's token if we already own the folder pointer (resume); else mint a new one (fresh / claim)
  const localPtr = listPointers().find((p) => p.id === id);
  const token = localPtr?.token || randomUUID();
  const data = {
    alias: id,
    sessionToken: token,
    displayName: String(flags.name || flags.alias),
    emoji: flags.emoji ? String(flags.emoji) : (existing?.emoji || pickEmoji(id)),
    army: String(flags.army || existing?.army || 'unassigned'),
    project: String(flags.project || existing?.project || path.basename(process.cwd())),
    machine: os.hostname(),
    cwd: process.cwd(),
    status: String(flags.status || existing?.status || 'standby'),
    task: String(flags.task || existing?.task || ''),
    taskAt: flags.task ? now() : (existing?.taskAt || now()),
    summaryShort: String(flags.short || existing?.summaryShort || ''),
    summaryLong: String(flags.long || existing?.summaryLong || ''),
    tags: existing?.tags || [],
    archived: false,
    createdAt: existing?.createdAt || now(),
    updatedAt: now(),
    lastHeartbeat: now(),
  };
  data.history = await appendHistory(id, existing ? 'Session resumed' : `Enlisted: ${data.displayName}`, 'system');
  if (flags.from) { data.handoffFrom = String(flags.from); }
  await patchDoc(id, data);
  writePointer({ id, token, displayName: data.displayName, project: data.project, army: data.army });
  console.log(`${data.emoji} Reporting for duty — "${data.displayName}" [${id}] · army "${data.army}" · project "${data.project}".`);
  console.log(`Status: ${data.status}. Dashboard will show you live.`);
  const others = listPointers().filter((p) => p.id !== id);
  if (others.length) {
    console.log(`⚠ This folder also has: ${others.map((p) => p.id).join(', ')}. Since sessions share it, pass --alias "${id}" on EVERY command so you never touch another unit.`);
  }
}

async function cmdStatus(positional, flags) {
  const id = await requireOwned(flags);
  const status = STATUS_ALIASES[positional[0]] || positional[0];
  if (!STATUSES.includes(status)) {
    console.error(`status must be one of: ${STATUSES.join(', ')}`); process.exit(1);
  }
  const patch = { status, updatedAt: now(), lastHeartbeat: now() };
  if (flags.task !== undefined && flags.task !== true) patch.task = String(flags.task);
  // Auto-clear ephemeral work artifacts so they never go stale across phases:
  //  - standby/done end a work cycle → wipe the on-screen task, the plan/report and check steps
  //  - leaving 'review' → check steps belonged to that review, so wipe them
  if (status === 'standby' || status === 'done') {
    patch.task = ''; patch.report = ''; patch.reportTitle = ''; patch.checkSteps = []; patch.checkNote = '';
  } else if (status !== 'review') {
    patch.checkSteps = []; patch.checkNote = '';
  }
  if ('task' in patch) patch.taskAt = now(); // stamp so the bubble knows task vs note freshness
  const noteText = flags.note && flags.note !== true ? String(flags.note) : `→ ${status}`;
  patch.history = await appendHistory(id, noteText, 'status');
  await patchDoc(id, patch);
  console.log(`✔ ${id} is now: ${status}${patch.task ? ` — ${patch.task}` : ''}`);
  if ((status === 'implementing' || status === 'brainstorming') && !patch.task) {
    console.log('  tip: add --task "what you\'re doing right now" — it\'s the line that speaks on the board. Keep it fresh.');
  }
}

// Update ONLY the on-screen current task (the speech bubble). Cheap way to keep it fresh.
async function cmdTask(positional, flags) {
  const id = await requireOwned(flags);
  const text = positional.filter((s) => s && s !== true).join(' ');
  if (!text) { console.error('task needs text: fleet task "what you\'re doing right now"'); process.exit(1); }
  await patchDoc(id, { task: text, taskAt: now(), updatedAt: now(), lastHeartbeat: now() });
  console.log(`✔ ${id} now working on: ${text}`);
}

async function cmdNote(positional, flags) {
  const id = await requireOwned(flags);
  const text = positional.join(' ') || flags.text;
  if (!text || text === true) { console.error('note needs text: fleet note "did X"'); process.exit(1); }
  const patch = { updatedAt: now(), lastHeartbeat: now() };
  if (flags.task && flags.task !== true) { patch.task = String(flags.task); patch.taskAt = now(); }
  patch.history = await appendHistory(id, String(text), 'note');
  await patchDoc(id, patch);
  console.log(`✔ logged: ${text}`);
}

async function cmdSummary(flags) {
  const id = await requireOwned(flags);
  const patch = { updatedAt: now(), lastHeartbeat: now() };
  if (flags.short && flags.short !== true) patch.summaryShort = String(flags.short);
  if (flags.long && flags.long !== true) patch.summaryLong = String(flags.long);
  if (!patch.summaryShort && !patch.summaryLong) {
    console.error('summary needs --short "..." and/or --long "..."'); process.exit(1);
  }
  await patchDoc(id, patch);
  console.log(`✔ summary updated for ${id}`);
}

async function cmdBeat(flags) {
  const id = await requireOwned(flags);
  await patchDoc(id, { lastHeartbeat: now() });
  console.log(`💓 ${id}`);
}

// A research / prep deliverable — a breakdown Shlomi reads and reviews.
async function cmdReport(positional, flags) {
  const id = await requireOwned(flags);
  const patch = { updatedAt: now(), lastHeartbeat: now() };
  if (flags.clear) { patch.report = ''; patch.reportTitle = ''; }
  if (flags.title && flags.title !== true) patch.reportTitle = String(flags.title);
  let text = '';
  if (flags.file && flags.file !== true) {
    try { text = fs.readFileSync(String(flags.file), 'utf8'); }
    catch { console.error(`can't read file: ${flags.file}`); process.exit(1); }
  } else {
    text = positional.filter((s) => s && s !== true).join(' ');
  }
  if (text) patch.report = text;
  if (!('report' in patch) && !('reportTitle' in patch)) {
    console.error('report needs text: fleet report "your findings…"  [--title "..."] [--file path] [--clear]'); process.exit(1);
  }
  await patchDoc(id, patch);
  console.log(`✔ report updated for ${id}${patch.report ? ` (${patch.report.length} chars)` : ''}`);
}

// Structured "how to check" — the steps Shlomi follows to verify the latest work.
async function cmdCheck(positional, flags) {
  const id = await requireOwned(flags);
  const patch = { updatedAt: now(), lastHeartbeat: now() };
  if (flags.clear) { patch.checkSteps = []; patch.checkNote = ''; }
  const steps = positional.filter((s) => s && s !== true);
  if (steps.length) patch.checkSteps = steps;
  if (flags.note && flags.note !== true) patch.checkNote = String(flags.note);
  if (!('checkSteps' in patch) && !('checkNote' in patch)) {
    console.error('check needs steps: fleet check "Open X" "Click Y" "Verify Z"  [--note "how to run it"] [--clear]'); process.exit(1);
  }
  await patchDoc(id, patch);
  console.log(`✔ how-to-check updated for ${id}${patch.checkSteps ? ` (${patch.checkSteps.length} steps)` : ''}`);
}

async function cmdDone(flags) {
  const id = await requireOwned(flags);
  const history = await appendHistory(id, flags.note && flags.note !== true ? String(flags.note) : 'Mission complete', 'status');
  await patchDoc(id, { status: 'done', updatedAt: now(), lastHeartbeat: now(), history });
  console.log(`🏁 ${id} marked done.`);
}

async function cmdList() {
  const docs = (await listDocs()).filter(d => !d.archived);
  docs.sort((a, b) => (b.lastHeartbeat || 0) - (a.lastHeartbeat || 0));
  if (!docs.length) { console.log('No sessions enlisted yet.'); return; }
  for (const d of docs) {
    const mins = d.lastHeartbeat ? Math.round((now() - d.lastHeartbeat) / 60000) : '?';
    console.log(`${d.emoji || '🤖'}  ${(d.displayName || d.id).padEnd(26)} ${String(d.status).padEnd(13)} ${String(d.project || '').padEnd(20)} ${mins}m ago`);
  }
}

async function cmdShow(positional, flags) {
  const id = positional[0] ? slug(positional[0]) : resolveId(flags);
  if (!id) { console.error('show needs an alias: fleet show aaa'); process.exit(1); }
  const d = await getDoc(id);
  if (!d) { console.error(`No session "${id}".`); process.exit(1); }
  console.log(`${d.emoji || '🤖'}  ${d.displayName} [${d.id}]`);
  console.log(`project: ${d.project}   status: ${d.status}   machine: ${d.machine}`);
  console.log(`task: ${d.task || '—'}`);
  console.log(`short: ${d.summaryShort || '—'}`);
  if (d.summaryLong) console.log(`long:\n${d.summaryLong}`);
  console.log('history:');
  for (const h of (d.history || []).slice(-20)) {
    console.log(`  [${new Date(h.ts).toLocaleString()}] (${h.kind}) ${h.text}`);
  }
}

async function cmdHandoff(positional, flags) {
  // Prints a ready-to-paste prompt to hand a (usually dead) session to a fresh one.
  const id = positional[0] ? slug(positional[0]) : resolveId(flags);
  if (!id) { console.error('handoff needs an alias: fleet handoff aaa'); process.exit(1); }
  const d = await getDoc(id);
  if (!d) { console.error(`No session "${id}".`); process.exit(1); }
  const recent = (d.history || []).slice(-25).map(h => `- (${h.kind}) ${h.text}`).join('\n');
  console.log(`You are taking over the work of a previous fleet unit that is no longer active.

PREVIOUS UNIT: "${d.displayName}" [${d.id}]
PROJECT: ${d.project}   (cwd was: ${d.cwd})
LAST STATUS: ${d.status}
CURRENT TASK: ${d.task || '—'}

SHORT SUMMARY:
${d.summaryShort || '—'}

FULL SUMMARY:
${d.summaryLong || '—'}

RECENT HISTORY:
${recent || '—'}

Continue this work from where it left off. First, read FLEET_PROTOCOL.md and enlist yourself:
  node ${process.argv[1].replace(/\\/g, '/')} register --alias "${d.id}-2" --name "${d.displayName} (cont.)" --army "${d.army || 'unassigned'}" --project "${d.project}" --from "${d.id}"
Then set your status and keep the summary current as you go.`);
}

async function cmdArchive(positional, flags) {
  const id = positional[0] ? slug(positional[0]) : resolveId(flags);
  if (!id) { console.error('archive needs an alias'); process.exit(1); }
  await patchDoc(id, { archived: true, updatedAt: now() });
  console.log(`🗄  archived ${id}`);
}

async function cmdRemove(positional) {
  const id = positional[0] ? slug(positional[0]) : null;
  if (!id) { console.error('remove needs an alias'); process.exit(1); }
  await deleteDoc(id);
  console.log(`🗑  removed ${id}`);
}

function usage() {
  console.log(`Fleet CLI — report a session's state to the fleet.

  register  --alias "aaa" [--name "..."] [--army "..."] [--project "..."] [--emoji "🤖"] [--task "..."] [--from "olddead"]
  status    <${STATUSES.join('|')}> [--task "..."] [--note "..."]
  task      "what you're doing"    update ONLY the on-screen current task (the speech bubble)
  note      "free text"            append a history entry (+ heartbeat)
  summary   --short "..." [--long "..."]
  report    "your findings…"       a research/prep deliverable to review (+ --title, --file path, --clear)
  check     "step 1" "step 2" …    how to verify your latest work (+ --note "how to run it", --clear)
  beat                             heartbeat only (I'm still alive)
  done      [--note "..."]
  list                             list all active sessions
  show      [alias]                full detail + recent history
  handoff   [alias]                print a paste-ready takeover prompt for a dead unit
  archive   [alias]                hide from board
  remove    <alias>                delete permanently

Identity resolves from --alias, then $FLEET_SESSION, then a per-alias pointer file in the CWD.
If a folder holds MORE THAN ONE unit, commands without --alias refuse (so you can't clobber
another unit). When several sessions share a folder, always pass --alias "<your-id>".
--force overrides the "owned by another session" guard.`);
}

async function main() {
  const [, , cmd, ...rest] = process.argv;
  const { positional, flags } = parseArgs(rest);
  try {
    switch (cmd) {
      case 'register': await cmdRegister(flags); break;
      case 'status': await cmdStatus(positional, flags); break;
      case 'note': await cmdNote(positional, flags); break;
      case 'task': await cmdTask(positional, flags); break;
      case 'report': await cmdReport(positional, flags); break;
      case 'check': await cmdCheck(positional, flags); break;
      case 'summary': await cmdSummary(flags); break;
      case 'beat': case 'heartbeat': await cmdBeat(flags); break;
      case 'done': await cmdDone(flags); break;
      case 'list': await cmdList(); break;
      case 'show': await cmdShow(positional, flags); break;
      case 'handoff': await cmdHandoff(positional, flags); break;
      case 'archive': await cmdArchive(positional, flags); break;
      case 'remove': case 'delete': await cmdRemove(positional); break;
      default: usage();
    }
  } catch (err) {
    console.error(`✖ ${err.message}`);
    process.exit(1);
  }
}

main();
