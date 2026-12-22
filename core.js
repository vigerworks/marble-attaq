// Spielregeln und Löser für Marble Attaq.
// Zustand: Array mit R*S Zellen, Index ring*S+feld. Ring 0 = unten/außen.
// Zelle: 0 leer, 1..8 Farbe, 9 Joker, +16 = eingefroren.
export const ICE = 16, WILD = 9;
export const col = v => v & 15;

const match = (a, b) => a && b && ((a & 15) === (b & 15) || (a & 15) === WILD || (b & 15) === WILD);

// Drei gleiche übereinander? Liefert die drei Zellen oder null.
function triple(c, R, S, s) {
  for (let r = 0; r + 2 < R; r++) {
    let f = 0, ok = true;
    for (let i = 0; i < 3; i++) {
      const v = c[(r + i) * S + s];
      if (!v || v & ICE) { ok = false; break; }
      if (v === WILD) continue;
      if (f && f !== v) { ok = false; break; }
      f = v;
    }
    if (ok) return [r * S + s, (r + 1) * S + s, (r + 2) * S + s];
  }
  return null;
}

// Schwerkraft, Auftauen, Dreier abräumen, bis Ruhe ist.
// log sammelt Phasen: {falls:[[von,nach]], thaws:[zelle], pops:[[z,z,z]]}
export function settle(c, R, S, log) {
  for (;;) {
    const falls = log ? [] : null;
    for (let s = 0; s < S; s++) {
      let free = 0;
      for (let r = 0; r < R; r++) {
        const v = c[r * S + s];
        if (!v) continue;
        if (v & ICE) { free = r + 1; continue; }
        if (free < r) {
          c[free * S + s] = v; c[r * S + s] = 0;
          if (log) falls.push([r * S + s, free * S + s]);
        }
        free++;
      }
    }
    const thaws = [], pops = [];
    for (let i = 0; i < c.length; i++) {
      if (c[i] & ICE && ((i >= S && match(c[i], c[i - S])) || (i + S < c.length && match(c[i], c[i + S])))) thaws.push(i);
    }
    for (const i of thaws) c[i] &= 15;
    for (let s = 0; s < S; s++) {
      const t = triple(c, R, S, s);
      if (t) { pops.push(t); for (const i of t) c[i] = 0; }
    }
    if (log && (falls.length || thaws.length || pops.length)) log.push({ falls, thaws, pops });
    if (!thaws.length && !pops.length) return c;
  }
}

export function spin(c, S, r, k) {
  const o = r * S, t = c.slice(o, o + S);
  for (let s = 0; s < S; s++) c[o + (((s + k) % S) + S) % S] = t[s];
}

// rings[r]: 0 frei, 1 rostig (nur ein Feld je Zug), {g:partner,d:±1} Zahnrad
export function turn(cells, lv, r, k, log) {
  const c = cells.slice(), { R, S, rings } = lv;
  spin(c, S, r, k);
  const t = rings[r];
  if (t && t.g !== undefined) spin(c, S, t.g, k * t.d);
  return settle(c, R, S, log);
}

export function moves(lv) {
  const m = [], half = lv.S / 2;
  for (let r = 0; r < lv.R; r++) {
    const t = lv.rings[r];
    if (t && t.g !== undefined && t.g < r) continue;
    if (t === 1) { m.push([r, 1], [r, -1]); continue; }
    for (let k = 1; k < lv.S; k++) m.push([r, k > half ? k - lv.S : k]);
  }
  return m;
}

export const solved = c => c.every(v => !v);

// Murmeln fallen nur nach unten. Jeder Dreier braucht eine Murmel ab Ring 2
// und zwei ab Ring 1: reicht das nicht mehr, ist die Stellung verloren.
export function dead(c, S) {
  let n = 0, n0 = 0, n1 = 0;
  for (let i = 0; i < c.length; i++) if (c[i]) { n++; if (i < S) n0++; else if (i < 2 * S) n1++; }
  const g = n / 3;
  return n > 0 && (n < 3 || n0 > g || n0 + n1 > 2 * g);
}

function score(c, R, S) {
  let n = 0, n0 = 0, n1 = 0, pair = 0;
  for (let i = 0; i < c.length; i++) {
    const v = c[i];
    if (!v) continue;
    n++; if (i < S) n0++; else if (i < 2 * S) n1++;
    if (v & ICE) n += .6;
    if (i >= S && match(v, c[i - S])) pair++;
  }
  const g = n / 3;
  return n - pair * 1.1 - Math.min(2, g - n0) * .35 - Math.min(2, 2 * g - n0 - n1) * .35;
}

// Drehung des ganzen Turms ändert nichts: kleinste Drehung als Schlüssel
function key(c, R, S) {
  const k = [];
  for (let s = 0; s < S; s++) { let v = 0; for (let r = 0; r < R; r++) v = v * 32 + c[r * S + s]; k.push(v); }
  let b = 0;
  for (let i = 1; i < S; i++) for (let j = 0; j < S; j++) {
    const x = k[(i + j) % S], y = k[(b + j) % S];
    if (x !== y) { if (x < y) b = i; break; }
  }
  let t = '';
  for (let j = 0; j < S; j++) t += k[(b + j) % S] + ',';
  return t;
}

// Strahlensuche; bei kleiner Tiefe vollständig. Liefert Zugliste oder null.
export function solve(cells, lv, width = 500, maxDepth = 40) {
  const { R, S } = lv;
  if (solved(cells)) return [];
  const ms = moves(lv), seen = new Set([key(cells, R, S)]);
  let layer = [{ c: cells, p: null, m: null }];
  for (let d = 0; d < maxDepth; d++) {
    const next = [];
    for (const n of layer) for (const m of ms) {
      const c = turn(n.c, lv, m[0], m[1]);
      const node = { c, p: n, m };
      if (solved(c)) { const path = []; for (let x = node; x.m; x = x.p) path.unshift(x.m); return path; }
      if (dead(c, S)) continue;
      const k = key(c, R, S);
      if (seen.has(k)) continue;
      seen.add(k); node.h = score(c, R, S); next.push(node);
    }
    if (!next.length) return null;
    next.sort((a, b) => a.h - b.h);
    layer = next.slice(0, width);
  }
  return null;
}
