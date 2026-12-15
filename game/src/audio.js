// Mirror Harbor — tiny WebAudio sound effects, synthesised on the fly.
// No audio files, no network: each cue is a short oscillator blip with an
// exponential decay. The AudioContext is created lazily on the first user
// gesture so browsers never block it, and every call is failure-proof.

let ctx = null;

function ensure() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume().catch(() => {}); return ctx; }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  } catch { return null; }
  return ctx;
}

// Call from any pointer/key handler so the context unlocks inside a gesture.
export function unlockAudio() { ensure(); }

function tone(freq, dur, type = 'sine', gain = 0.12, when = 0, slideTo = null) {
  const ac = ensure(); if (!ac) return;
  try {
    const t0 = ac.currentTime + when;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(ac.destination);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  } catch { /* sound is decoration; never break the game for it */ }
}

export const sfx = {
  find(streak = 1) { // rising two-note chime, brighter as the streak grows
    const base = 660 + Math.min(streak, 8) * 40;
    tone(base, 0.14, 'sine', 0.14);
    tone(base * 1.5, 0.22, 'sine', 0.12, 0.07);
  },
  wrong() { tone(180, 0.22, 'sawtooth', 0.07, 0, 110); },
  hint() { tone(880, 0.3, 'triangle', 0.1, 0, 1320); },
  tick() { tone(1200, 0.05, 'square', 0.04); },
  win() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.32, 'triangle', 0.13, i * 0.11)); },
  lose() { [392, 330, 262].forEach((f, i) => tone(f, 0.34, 'triangle', 0.11, i * 0.14)); },
  click() { tone(520, 0.06, 'triangle', 0.06); },
};
