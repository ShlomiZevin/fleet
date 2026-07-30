// Synthesized notification blips via Web Audio — no audio files, self-contained.
let ctx;
function actx() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } }
  return ctx;
}

// Browsers require a user gesture before audio can play — call this on first interaction.
export function primeAudio() {
  const c = actx();
  if (c && c.state === 'suspended') c.resume().catch(() => {});
}

function tone(freq, start, dur, type = 'sine', gain = 0.07) {
  const c = actx();
  if (!c) return;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.value = freq;
  o.connect(g);
  g.connect(c.destination);
  const t0 = c.currentTime + start;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.start(t0);
  o.stop(t0 + dur + 0.03);
}

// A distinct little motif per status.
export function playStatusSound(statusKey) {
  const c = actx();
  if (!c) return;
  if (c.state === 'suspended') c.resume().catch(() => {});
  try {
    switch (statusKey) {
      case 'waiting_reply':                                    // "I need you" — bright rising ding-ding
      case 'awaiting_go': tone(880, 0, 0.12, 'triangle', 0.085); tone(1174, 0.11, 0.17, 'triangle', 0.085); break;
      case 'stuck':       tone(330, 0, 0.16, 'sawtooth', 0.06); tone(233, 0.16, 0.24, 'sawtooth', 0.06); break; // low alert
      case 'review':      tone(659, 0, 0.10, 'sine', 0.075); tone(988, 0.10, 0.18, 'sine', 0.075); break;        // pleasant up
      case 'done':        tone(523, 0, 0.09); tone(659, 0.09, 0.09); tone(784, 0.18, 0.24); break;               // triumphant arpeggio
      case 'implementing':tone(740, 0, 0.09, 'sine', 0.06); break;                                               // work blip
      case 'brainstorming':tone(587, 0, 0.13, 'sine', 0.05); break;                                              // soft
      default:            tone(620, 0, 0.08, 'sine', 0.05);                                                      // standby / generic
    }
  } catch { /* ignore */ }
}
