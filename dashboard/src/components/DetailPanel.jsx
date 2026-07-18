import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { STATUS, STATUS_ORDER, meta, effectiveStatus, normStatus, relTime } from '../statuses.js';
import { archiveSession, updateSession } from '../firebase.js';

const MD_COMPONENTS = {
  table: (props) => <div className="md-tablewrap"><table {...props} /></div>,
  a: (props) => <a {...props} target="_blank" rel="noreferrer" />,
};

const CLI_PATH = 'c:/workspace/fleet/fleet.mjs';
const EDITABLE_STATUSES = STATUS_ORDER.filter((k) => k !== 'dead'); // 'dead' is auto, not set by hand

function buildHandoff(s) {
  const recent = (s.history || []).slice(-25).reverse().map((h) => `- ${h.text}`).join('\n');
  return `You are taking over the work of a previous fleet unit that is no longer active.

PREVIOUS UNIT: "${s.displayName}" [${s.id}]
ARMY: ${s.army || '—'}   PROJECT: ${s.project}   (cwd was: ${s.cwd || '—'})
LAST STATUS: ${s.status}
CURRENT TASK: ${s.task || '—'}

SHORT SUMMARY:
${s.summaryShort || '—'}

FULL SUMMARY:
${s.summaryLong || '—'}

RECENT PROGRESS (task trail — most recent first):
${recent || '—'}

To understand where things stand, read the RECENT PROGRESS above — that's the trail of features/work
already done. Then continue from there. First read FLEET_PROTOCOL.md and enlist:
  node ${CLI_PATH} register --alias "${s.id}-2" --name "${s.displayName} (cont.)" --army "${s.army || 'unassigned'}" --project "${s.project}" --from "${s.id}"
Then set your status and keep the summary + task trail current as you go.`;
}

export default function DetailPanel({ session, onClose }) {
  const [copied, setCopied] = useState('');
  const [form, setForm] = useState(null); // non-null == editing
  const [reportOpen, setReportOpen] = useState(false);

  const editing = !!form;
  const statusKey = effectiveStatus(session);
  const m = meta(statusKey);
  const trail = [...(session.history || [])].reverse(); // newest first
  const latest = trail.slice(0, 3);
  const earlier = trail.slice(3);

  const copy = (text, tag) => navigator.clipboard.writeText(text).then(() => { setCopied(tag); setTimeout(() => setCopied(''), 1600); });

  // Approve a "ready for review" unit straight from the screen → back to standby.
  // The session is NOT notified; this is a dashboard-side state change.
  const approve = () => {
    const history = [...(session.history || []), { ts: Date.now(), text: '✔ Approved — back to standby', kind: 'status' }];
    updateSession(session.id, { status: 'standby', task: '', history, updatedAt: Date.now() });
  };

  const startEdit = () => setForm({
    emoji: session.emoji || '🤖',
    displayName: session.displayName || '',
    status: normStatus(session.status),
    army: session.army || '',
    project: session.project || '',
    task: session.task || '',
    summaryShort: session.summaryShort || '',
    summaryLong: session.summaryLong || '',
    reportTitle: session.reportTitle || '',
    report: session.report || '',
    checkNote: session.checkNote || '',
    checkSteps: [...(session.checkSteps || [])],
    history: [...(session.history || [])],
  });

  const save = async () => {
    await updateSession(session.id, {
      emoji: form.emoji, displayName: form.displayName, status: form.status,
      army: form.army || 'unassigned', project: form.project, task: form.task,
      summaryShort: form.summaryShort, summaryLong: form.summaryLong,
      reportTitle: form.reportTitle, report: form.report,
      checkNote: form.checkNote, checkSteps: form.checkSteps.filter((s) => s.trim()),
      history: form.history,
    });
    setForm(null);
  };

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const setHist = (i, v) => setForm((f) => { const h = [...f.history]; h[i] = { ...h[i], text: v }; return { ...f, history: h }; });
  const delHist = (i) => setForm((f) => ({ ...f, history: f.history.filter((_, j) => j !== i) }));
  const setCheck = (i, v) => setForm((f) => { const c = [...f.checkSteps]; c[i] = v; return { ...f, checkSteps: c }; });
  const delCheck = (i) => setForm((f) => ({ ...f, checkSteps: f.checkSteps.filter((_, j) => j !== i) }));
  const addCheck = () => setForm((f) => ({ ...f, checkSteps: [...f.checkSteps, ''] }));

  return (
    <AnimatePresence>
      <motion.div className="panel-scrim" onClick={onClose}
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
        <motion.aside className="panel" onClick={(e) => e.stopPropagation()}
          initial={{ x: 460 }} animate={{ x: 0 }} exit={{ x: 460 }}
          transition={{ type: 'spring', stiffness: 300, damping: 32 }}>

          <button className="panel__close" onClick={onClose}>✕</button>

          {!editing ? (
            <>
              <header className="panel__head">
                <span className="panel__emoji" style={{ '--c': m.color }}>{session.emoji || '🤖'}</span>
                <div className="panel__headmain">
                  <h2>{session.displayName || session.id}</h2>
                  <div className="panel__sub">
                    <span className="chip" style={{ '--c': m.color }}>{m.emoji} {m.label}</span>
                    <span className="panel__proj">{session.army} · {session.project}</span>
                  </div>
                </div>
                <button className="btn panel__edit" onClick={startEdit}>✏️ Edit</button>
              </header>

              {/* TASK — the headline */}
              <div className="panel__task">
                <div className="panel__task-label">Working on</div>
                <div className="panel__task-text">{session.task || '—'}</div>
                {session.summaryShort && <div className="panel__task-sub">{session.summaryShort}</div>}
              </div>

              {/* REPORT — a research / prep deliverable to read & review */}
              {session.report && (
                <section className="panel__report">
                  <div className="panel__report-head">
                    <span>📋 {session.reportTitle || 'Report'}</span>
                    <button className="report-expand" onClick={() => setReportOpen(true)}>⤢ Expand</button>
                  </div>
                  <div className="panel__report-body md" onClick={() => setReportOpen(true)} title="Click to expand">
                    <ReactMarkdown remarkPlugins={[remarkGfm]} components={MD_COMPONENTS}>{session.report}</ReactMarkdown>
                  </div>
                </section>
              )}

              {/* HOW TO CHECK — structured verification steps for the latest work */}
              {(statusKey === 'review' || (session.checkSteps && session.checkSteps.length)) && (
                <section className="panel__check">
                  <div className="panel__check-head">🔍 How to check this</div>
                  {session.checkNote && <p className="panel__check-note">{session.checkNote}</p>}
                  {session.checkSteps && session.checkSteps.length ? (
                    <ol className="checklist">
                      {session.checkSteps.map((s, i) => (
                        <li key={i} className="checklist__item">
                          <span className="checklist__n">{i + 1}</span>
                          <span className="checklist__t">{s}</span>
                        </li>
                      ))}
                    </ol>
                  ) : <p className="panel__hint">No check steps posted yet — the unit should run <code>fleet check …</code>.</p>}
                </section>
              )}

              {/* one-click approve for units awaiting review */}
              {statusKey === 'review' && (
                <div className="panel__approve">
                  <div className="panel__approve-main">
                    <div className="panel__approve-t">✅ Ready for your review</div>
                    <div className="panel__approve-s">Approve to send it back to standby. The session isn't notified.</div>
                  </div>
                  <button className="btn btn--accent panel__approve-btn" onClick={approve}>✔ Approve</button>
                </div>
              )}

              <div className="panel__meta panel__meta--slim">
                <div><b>Last signal</b><span>{relTime(session.lastHeartbeat)}</span></div>
                <div><b>Army</b><span>{session.army || '—'}</span></div>
                <div><b>Machine</b><span>{session.machine || '—'}</span></div>
              </div>

              {/* LATEST PROGRESS — last 3 things done */}
              <section className="panel__sec">
                <h3>Latest progress</h3>
                {latest.length ? (
                  <ol className="latest">
                    {latest.map((h, i) => (
                      <li key={i} className="latest__item">
                        <span className="latest__num">{i + 1}</span>
                        <div>
                          <div className="latest__text">{h.text}</div>
                          <div className="latest__ts">{relTime(h.ts)}</div>
                        </div>
                      </li>
                    ))}
                  </ol>
                ) : <p className="panel__hint">No progress logged yet.</p>}

                {earlier.length > 0 && (
                  <details className="panel__earlier">
                    <summary>Earlier ({earlier.length})</summary>
                    <ol className="timeline">
                      {earlier.map((h, i) => (
                        <li key={i} className={`tl tl--${h.kind}`}>
                          <span className="tl__dot" />
                          <div className="tl__body">
                            <div className="tl__text">{h.text}</div>
                            <div className="tl__ts">{relTime(h.ts)} · {h.kind}</div>
                          </div>
                        </li>
                      ))}
                    </ol>
                  </details>
                )}
              </section>

              {/* REATTACH */}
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
            </>
          ) : (
            /* ---------- EDIT MODE ---------- */
            <div className="edit">
              <h2 className="edit__title">Edit unit</h2>

              <div className="edit__row edit__row--split">
                <label className="edit__f edit__f--emoji"><span>Emoji</span>
                  <input value={form.emoji} onChange={(e) => set('emoji', e.target.value)} />
                </label>
                <label className="edit__f"><span>Codename</span>
                  <input value={form.displayName} onChange={(e) => set('displayName', e.target.value)} />
                </label>
              </div>

              <label className="edit__f"><span>Status</span>
                <select value={form.status} onChange={(e) => set('status', e.target.value)}>
                  {EDITABLE_STATUSES.map((k) => <option key={k} value={k}>{STATUS[k].emoji} {STATUS[k].label} — {STATUS[k].sub}</option>)}
                </select>
              </label>

              <div className="edit__row edit__row--split">
                <label className="edit__f"><span>Army</span>
                  <input value={form.army} onChange={(e) => set('army', e.target.value)} />
                </label>
                <label className="edit__f"><span>Project</span>
                  <input value={form.project} onChange={(e) => set('project', e.target.value)} />
                </label>
              </div>

              <label className="edit__f"><span>Current task</span>
                <textarea rows={2} value={form.task} onChange={(e) => set('task', e.target.value)} />
              </label>
              <label className="edit__f"><span>Short summary</span>
                <input value={form.summaryShort} onChange={(e) => set('summaryShort', e.target.value)} />
              </label>
              <label className="edit__f"><span>Long summary (for reattach)</span>
                <textarea rows={4} value={form.summaryLong} onChange={(e) => set('summaryLong', e.target.value)} />
              </label>

              <label className="edit__f"><span>Report title (optional)</span>
                <input value={form.reportTitle} onChange={(e) => set('reportTitle', e.target.value)} placeholder="e.g. Payment-provider comparison" />
              </label>
              <label className="edit__f"><span>Report / findings (research deliverable)</span>
                <textarea rows={6} value={form.report} onChange={(e) => set('report', e.target.value)} placeholder="The breakdown / summary you asked the unit to prepare…" />
              </label>

              <label className="edit__f"><span>How to check — intro (optional)</span>
                <input value={form.checkNote} onChange={(e) => set('checkNote', e.target.value)} placeholder="e.g. run npm dev, open localhost:3000" />
              </label>
              <div className="edit__f">
                <span>How to check — steps ({form.checkSteps.length})</span>
                <div className="edit__hist">
                  {form.checkSteps.map((s, i) => (
                    <div key={i} className="edit__histrow">
                      <input value={s} onChange={(e) => setCheck(i, e.target.value)} placeholder={`Step ${i + 1}`} />
                      <button className="edit__del" title="Delete" onClick={() => delCheck(i)}>✕</button>
                    </div>
                  ))}
                  <button className="edit__add" onClick={addCheck}>＋ Add step</button>
                </div>
              </div>

              <div className="edit__f">
                <span>Task trail ({form.history.length})</span>
                <div className="edit__hist">
                  {form.history.slice().reverse().map((h, ri) => {
                    const i = form.history.length - 1 - ri; // real index (list shown newest-first)
                    return (
                      <div key={i} className="edit__histrow">
                        <input value={h.text} onChange={(e) => setHist(i, e.target.value)} />
                        <button className="edit__del" title="Delete" onClick={() => delHist(i)}>✕</button>
                      </div>
                    );
                  })}
                  {!form.history.length && <p className="panel__hint">No entries.</p>}
                </div>
              </div>

              <div className="edit__actions">
                <button className="btn" onClick={() => setForm(null)}>Cancel</button>
                <button className="btn btn--accent" onClick={save}>💾 Save changes</button>
              </div>
            </div>
          )}
        </motion.aside>

        <AnimatePresence>
          {reportOpen && session.report && (
            <motion.div className="reportmodal-scrim" onClick={(e) => { e.stopPropagation(); setReportOpen(false); }}
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <motion.div className="reportmodal" onClick={(e) => e.stopPropagation()}
                initial={{ scale: 0.96, y: 16, opacity: 0 }} animate={{ scale: 1, y: 0, opacity: 1 }} exit={{ scale: 0.96, opacity: 0 }}
                transition={{ type: 'spring', stiffness: 280, damping: 28 }}>
                <div className="reportmodal__head">
                  <h2>📋 {session.reportTitle || 'Report'} <span className="reportmodal__by">· {session.displayName || session.id}</span></h2>
                  <button className="panel__close" onClick={() => setReportOpen(false)}>✕</button>
                </div>
                <div className="reportmodal__body md">
                  <ReactMarkdown remarkPlugins={[remarkGfm]} components={MD_COMPONENTS}>{session.report}</ReactMarkdown>
                </div>
                <div className="reportmodal__foot">
                  <span className="panel__foot-time">{session.army} · {session.project}</span>
                  {statusKey === 'review'
                    ? <button className="btn panel__approve-btn" onClick={() => { approve(); setReportOpen(false); }}>✔ Approve</button>
                    : <button className="btn" onClick={() => setReportOpen(false)}>Close</button>}
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </AnimatePresence>
  );
}
