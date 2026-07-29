import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

const CLI = 'c:/workspace/fleet/fleet.mjs';
const PROTO = 'c:/workspace/fleet/FLEET_PROTOCOL.md';
const RULE = '━━━━━━━━━━━━━━━━━━━━━━━━';

const slugify = (s) => s.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'session';

function nameBlock(name) {
  const filled = name.trim();
  return `${RULE}
▶ NAME FOR THIS SESSION:  ${filled || '________________________'}
(this becomes the codename on the board — the concept of what this session is)`;
}

function enlistPrompt(army, name) {
  const nm = name.trim() || '<the NAME at the bottom>';
  const alias = name.trim() ? slugify(name) : '<slug-of-the-name>';
  return `You're a unit in my agent fleet — army "${army}". First read ${PROTO}.

Your identity/codename is the NAME at the bottom of this message — that's the concept of what this session is about. Don't start any real work yet; just enlist and stand by for orders.

Register from this project's folder:
  node ${CLI} register --alias "${alias}" --name "${nm}" --army "${army}" --project "<this project>" --status standby

ALWAYS pass --alias "${alias}" on EVERY fleet command below — other sessions may work in this same folder, and skipping --alias can overwrite the wrong unit.

Then wait for my next message. From now on, reporting to the fleet is a standing part of your job in this session:
- ⭐ KEEP THE SPEECH BUBBLE FRESH: it must always show what you're doing NOW. Every time your work changes, either update the task — node ${CLI} task --alias "${alias}" "doing X now" — or log a note; the newest of the two shows on the board. Never leave it describing finished work.
- whenever your state changes, set it: node ${CLI} status <standby|brainstorming|implementing|waiting_reply|review|awaiting_go|stuck|done> --alias "${alias}" --task "<plain-language what you're doing>"
- log each finished feature the moment it's done: node ${CLI} note --alias "${alias}" "<plain language — the WHAT, not the technical how>"
- keep a handoff summary current: node ${CLI} summary --alias "${alias}" --short "..." --long "..."
- if I asked you to RESEARCH/prepare something (not build), deliver a report I read on the board: node ${CLI} report --alias "${alias}" --title "..." "your findings, options, recommendation, open questions"
- when you finish something to verify, set status review AND post how to check it: node ${CLI} check --alias "${alias}" --note "how to run it" "Step 1" "Step 2" "Expected result"
The board shows your last 3 notes as "Latest progress", so keep them meaningful.

${nameBlock(name)}`;
}

function onboardPrompt(army, name) {
  const nm = name.trim() || '<the NAME at the bottom>';
  const alias = name.trim() ? slugify(name) : '<slug-of-the-name>';
  return `You're joining my agent fleet mid-flight — army "${army}". First read ${PROTO}.

Use the NAME at the bottom as your codename (the concept of what you're doing). ALWAYS pass --alias "${alias}" on EVERY command — other sessions may share this folder and skipping it can overwrite the wrong unit. Then look over EVERYTHING you've done in THIS conversation and report your real current state:

1) Register with a status that matches what you're doing right now:
   node ${CLI} register --alias "${alias}" --name "${nm}" --army "${army}" --project "<this project>" --task "<your current task>" --status <standby|brainstorming|implementing|waiting_reply|review|awaiting_go|stuck|done>

2) Capture progress so you're replaceable if you disappear:
   node ${CLI} summary --alias "${alias}" --short "<one-line what you own>" --long "<what's DONE, IN PROGRESS, NEXT, gotchas, key files>"

3) Rebuild your recent task trail — log the last few completed features as separate notes (most recent last):
   node ${CLI} note --alias "${alias}" "Built the X"

4) If I asked you to research/prepare something, deliver a report I read on the board:
   node ${CLI} report --alias "${alias}" --title "..." "findings, options, a recommendation, open questions"

5) When you finish something I should verify (status review), post how to check it — structured steps I can follow without reading code:
   node ${CLI} check --alias "${alias}" --note "how to run it" "Step 1" "Step 2" "Expected result"

Keep everything updated as you go, always with --alias "${alias}". Write --task and every note in plain language (the WHAT, not the technical how) — the board shows your last 3 notes as "Latest progress".

${nameBlock(name)}`;
}

function PromptCard({ title, hint, text }) {
  const [copied, setCopied] = useState(false);
  const copy = () => navigator.clipboard.writeText(text).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1600); });
  return (
    <div className="pcard">
      <div className="pcard__head">
        <div>
          <h4>{title}</h4>
          <p>{hint}</p>
        </div>
        <button className="btn btn--accent" onClick={copy}>{copied ? '✔ Copied' : '📋 Copy'}</button>
      </div>
      <pre className="pcard__body">{text}</pre>
    </div>
  );
}

export default function PromptsModal({ armies, onClose }) {
  const known = armies.length ? armies : ['BoostMind'];
  const [army, setArmy] = useState(known[0]);
  const [custom, setCustom] = useState('');
  const [name, setName] = useState('');
  const target = (custom.trim() || army);

  return (
    <AnimatePresence>
      <motion.div className="modal-scrim" onClick={onClose}
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
        <motion.div className="modal" onClick={(e) => e.stopPropagation()}
          initial={{ scale: 0.94, y: 16, opacity: 0 }} animate={{ scale: 1, y: 0, opacity: 1 }} exit={{ scale: 0.94, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 280, damping: 26 }}>
          <button className="panel__close" onClick={onClose}>✕</button>
          <h2 className="modal__title">➕ Enlist a session</h2>
          <p className="modal__lead">Copy a prompt and paste it into any Claude session (any project, any machine) to make it report into the fleet.</p>

          <div className="modal__army">
            <label>Army</label>
            <div className="modal__armypick">
              {known.map((a) => (
                <button key={a} className={`abtn ${!custom && army === a ? 'on' : ''}`} onClick={() => { setArmy(a); setCustom(''); }}>{a}</button>
              ))}
              <input placeholder="+ new army…" value={custom} onChange={(e) => setCustom(e.target.value)} />
            </div>
          </div>

          <div className="modal__army">
            <label>Session name / concept <span className="modal__opt">(optional — or leave blank and fill the ▶ line after pasting)</span></label>
            <input className="modal__name" placeholder='e.g. "Live Brain helper", "Checkout flow", "Booking scraper"'
              value={name} onChange={(e) => setName(e.target.value)} />
          </div>

          <PromptCard
            title="Enlist a fresh session"
            hint="Your first message to a new session — it enlists under the name you give and stands by for orders."
            text={enlistPrompt(target, name)}
          />
          <PromptCard
            title="Onboard a session that's already running"
            hint="For a session mid-task — it reviews what it has done so far and reports that current state."
            text={onboardPrompt(target, name)}
          />
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
