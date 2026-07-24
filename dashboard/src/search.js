// Tier 0 + Tier 1 search — pure code, no LLM.
// Tier 0: match query terms across the WHOLE record (name, task, summaries, report, task trail).
// Tier 1: rank — field weight + full-term coverage + "build verb" bonus + a little recency,
//         so the unit that BUILT a thing outranks one that merely mentioned/fixed it.

const BUILD_VERBS = /\b(built|build|building|add(?:ed|ing)?|implement(?:ed|ing)?|creat(?:ed|ing)?|develop(?:ed|ing)?|wrote|writing|shipped|introduc(?:ed|ing)|design(?:ed|ing)|wired|set up)\b/i;

function fragments(u) {
  const f = [];
  const push = (text, weight, kind) => { if (text && String(text).trim()) f.push({ text: String(text), weight, kind }); };
  push(u.displayName, 5, 'name');
  push(u.task, 4, 'task');
  push(u.summaryShort, 4, 'summary');
  push(u.summaryLong, 3, 'summary');
  push(u.reportTitle, 4, 'report');
  push(u.report, 3, 'report');
  push(u.project, 2, 'meta');
  push(u.army, 2, 'meta');
  push(u.id, 2, 'meta');
  push(u.checkNote, 2, 'check');
  push((u.checkSteps || []).join(' • '), 2, 'check');
  for (const h of (u.history || [])) push(h.text, 4, 'trail');
  return f;
}

function snippet(frag, idx) {
  const text = frag.text;
  const start = Math.max(0, idx - 60);
  const end = Math.min(text.length, idx + 150);
  return (start > 0 ? '… ' : '') + text.slice(start, end) + (end < text.length ? ' …' : '');
}

export function searchUnits(units, query) {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return [];
  const now = Date.now();
  const out = [];

  for (const u of units) {
    const frags = fragments(u);
    const found = new Set();
    let score = 0;
    let best = null; // highest-weight fragment that contained a term

    for (const fr of frags) {
      const low = fr.text.toLowerCase();
      let hitHere = false;
      let firstIdx = -1;
      for (const t of terms) {
        const idx = low.indexOf(t);
        if (idx >= 0) {
          score += fr.weight;         // field-weighted hit
          found.add(t);
          hitHere = true;
          if (firstIdx < 0 || idx < firstIdx) firstIdx = idx;
        }
      }
      if (hitHere) {
        if (BUILD_VERBS.test(fr.text)) score += 6;                 // builder > mentioner
        if (!best || fr.weight > best.frag.weight) best = { frag: fr, idx: firstIdx };
      }
    }

    if (!found.size) continue;
    if (found.size === terms.length) score += 10;                  // matched every word
    const age = now - (u.updatedAt || u.lastHeartbeat || 0);
    score += Math.max(0, 3 - age / (1000 * 60 * 60 * 24 * 3));     // small recency nudge (~3d)

    out.push({ unit: u, score, field: best?.frag.kind, snippet: best ? snippet(best.frag, best.idx) : '' });
  }

  out.sort((a, b) => b.score - a.score);
  return out;
}
