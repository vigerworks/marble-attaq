// Spielt jedes Level mehrfach völlig planlos an und prüft, ob es danach noch lösbar ist.
import { LEVELS } from '../levels.js';
import { act, solve, solved, moves, landing, ICE } from '../core.js';
let geprüft = 0, fest = 0, max = 0, zeit = 0;
for (const [i, l] of LEVELS.entries()) for (let g = 0; g < 12; g++) {
  let c = l.c; const n = 1 + Math.floor(Math.random() * 25);
  for (let k = 0; k < n && !solved(c); k++) {
    const m = moves(l);
    for (let q = l.S; q < c.length; q++) if (c[q] && !(c[q] & ICE) && !c[q - l.S]) m.push([-2, q]);
    for (let s = 0; s < l.S; s++) if (c[s] && !(c[s] & ICE)) { const t = Math.floor(Math.random() * l.S); if (landing(c, l.R, l.S, t, s) >= l.S) m.push([-1, s, t]); }
    c = act(c, l, m[Math.floor(Math.random() * m.length)]);
  }
  const t0 = performance.now(), sol = solve(c, l, 70, 40) || solve(c, l, 260, 40); zeit = Math.max(zeit, performance.now() - t0); geprüft++;
  if (!sol) { fest++; console.log('Level', i + 1, 'festgefahren', c.join()); } else max = Math.max(max, sol.length);
}
console.log({ geprüft, fest, 'längster Restweg': max, 'langsamste Suche ms': Math.round(zeit) });
