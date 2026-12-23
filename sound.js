// Klänge, live erzeugt (keine Dateien)
let ax = null, out = null, last = 0; export const sound = { on: true };
export function wake() {
  if (!sound.on) return;
  try { ax ??= new (window.AudioContext || window.webkitAudioContext)(); if (!out) { out = ax.createGain(); out.gain.value = .5; out.connect(ax.destination); } if (ax.state === 'suspended') ax.resume().catch(() => {}); } catch { }
}
function tone(f, d, v, type = 'sine', at = 0) {
  if (!sound.on || !ax || ax.state !== 'running') return;
  const t = ax.currentTime + at, o = ax.createOscillator(), g = ax.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + d);
  o.connect(g).connect(out); o.start(t); o.stop(t + d);
}
const P = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568, 1760, 2093];
export const tick = () => { tone(320, .05, .16, 'triangle'); tone(1250, .025, .05); };
export const clack = () => { tone(2100 + Math.random() * 300, .09, .12); tone(700, .06, .16, 'triangle'); };
export const pop = n => [0, 2, 4].forEach((k, i) => { const f = P[Math.min(10, k + n)]; tone(f, .5, .16, 'sine', i * .07); tone(f * 2.76, .2, .04, 'sine', i * .07); });
export const pin = row => { const n = performance.now(); if (n - last < 22) return; last = n; tone(P[10 - Math.min(10, row)], .16, .07); };
export const bin = v => tone(v > 7 ? 1568 : v > 3 ? 1047 : 659, .3, .12, 'triangle');
export const crack = () => { tone(3200, .12, .1, 'square'); tone(2300, .2, .07); };
export const nope = () => tone(150, .18, .2, 'triangle');
export const fanfare = () => [0, 2, 4, 5, 7].forEach((k, i) => tone(P[k], .5, .15, 'triangle', i * .09));
export const boss = () => { tone(110, .28, .22, 'triangle'); tone(165, .2, .1, 'triangle', .09); };
