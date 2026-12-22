// Prüft das Galtonbrett: Verteilung, Dauer, größte Überschneidung zweier Murmeln
import { B, make, step, done } from '../galton.js';
const f = Array(B.n).fill(0); let over = 0, maxT = 0, sumT = 0, pts = 0, hang = 0; const N = 400;
for (let g = 0; g < N; g++) {
  const n = [9, 18, 30][g % 3], b = make(n); let t = 0;
  while (!done(b) && t < 40) { step(b, 1 / 240, { bin: i => { f[i]++; pts += B.val[i]; } }); t += 1 / 240;
    for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) over = Math.max(over, 2 * B.r - Math.hypot(b[i].x - b[j].x, b[i].y - b[j].y)); }
  if (t >= 40) hang++; maxT = Math.max(maxT, t); sumT += t;
}
const s = f.reduce((a, b) => a + b); console.log('Fächer %', f.map(x => (x / s * 100).toFixed(1)).join(' '), '| Punkte je Murmel', (pts / s).toFixed(1), '| Dauer', (sumT / N).toFixed(1), 'max', maxT.toFixed(1), '| hängt', hang, '| Überschneidung max', (over / (2 * B.r) * 100).toFixed(0) + ' %');
