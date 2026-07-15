import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

const CLI = 'c:/workspace/fleet/fleet.mjs';
const PROTO = 'c:/workspace/fleet/FLEET_PROTOCOL.md';

function enlistPrompt(army) {
  return `You're a unit in my agent fleet. Read ${PROTO} and enlist yourself into army "${army}".

Pick a short, cool codename for yourself, then register (from this project's folder):
  node ${CLI} register --alias "<unique-slug>" --name "<Codename>" --army "${army}" --project "<this project>" --task "<what you're doing now>"

From now on, whenever your state changes, report it:
  node ${CLI} status <standby|learning|implementing|waiting_reply|review|blocked|done> --task "..." --note "..."

And keep a living handoff summary so another session could take over:
  node ${CLI} summary --short "<one line>" --long "<done / in progress / next / gotchas / key files>"

IMPORTANT: write your --task and every note in plain language a human instantly understands — the WHAT you accomplished, not the technical how. e.g. "Added crew-position assignment to the roster", NOT "ran migration 034, type-check clean".`;
}

function onboardPrompt(army) {
  return `You're joining my agent fleet mid-flight — into army "${army}". First read ${PROTO}.

Now look back over EVERYTHING you've done in THIS conversation so far, and report your real current state into the fleet:

1) Register with a cool codename, this project, and a status that matches what you're doing right now:
   node ${CLI} register --alias "<unique-slug>" --name "<Codename>" --army "${army}" --project "<this project>" --task "<your current task>"

2) Capture your progress so you're replaceable if you disappear:
   node ${CLI} summary --short "<one-line what you own>" --long "<what's DONE, what's IN PROGRESS, NEXT steps, gotchas, key files>"

Keep both updated as you go. If you finish or pause, set status to review or done. Statuses: standby, learning, implementing, waiting_reply, review, blocked, done.

IMPORTANT: write your --task and every note in plain language a human instantly understands — the WHAT you accomplished, not the technical how. e.g. "Fixed the flicker on the schedule screen", NOT "refactored useEffect deps, lint clean".`;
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

          <PromptCard
            title="Enlist a fresh session"
            hint="For a new session starting work — it registers itself, then keeps status + summary current."
            text={enlistPrompt(target)}
          />
          <PromptCard
            title="Onboard a session that's already running"
            hint="For a session mid-task — it reviews what it has done so far and reports that current state."
            text={onboardPrompt(target)}
          />
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
