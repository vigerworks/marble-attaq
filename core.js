// Spielregeln und Löser für Marble Attaq.
// Zustand: Array mit R*S Zellen, Index ring*S+feld. Ring 0 = unten/außen.
// Zelle: 0 leer, 1..8 Farbe, 9 Regenbogen, +16 = eingefroren.
// rings[r]: 0 frei, 1 rostig, {g, d} Zahnrad, {auto} Boss-Ring.
// Zug: [ring, felder] = drehen, [-1, von, nach] = Murmel aus Ring 0 der Linie
// "von" anheben und oben auf Linie "nach" setzen, [-2, zelle] = Murmel hinab-
// rollen lassen. Drehen allein lässt nichts fallen.
export const ICE = 16, WILD = 9;
export const col = v => v & 15;

const match = (a, b) => a && b && ((a & 15) === (b & 15) || (a & 15) === WILD || (b & 15) === WILD);

// Drei gleiche übereinander? Liefert die drei Zellen oder null.
// goal {f, last}: Farbe f rollt erst zuletzt (last) oder muss zuerst weg.
// Gesperrte Dreier bleiben einfach liegen, bis sie an der Reihe sind.
function gate(c, goal) {
  if (!goal) return null;
  let mine = false, rest = false;
  for (const v of c) { const f = v & 15; if (f === goal.f) mine = true; else if (f && f !== WILD) rest = true; }
  return goal.last ? (rest ? f => f !== goal.f : null) : (mine ? f => f === goal.f : null);
}
function triple(c, R, S, s, may) {
  for (let r = 0; r + 2 < R; r++) {
    let f = 0, ok = true;
    for (let i = 0; i < 3; i++) {
      const v = c[(r + i) * S + s];
      if (!v || v & ICE) { ok = false; break; }
      if (v === WILD) continue;
      if (f && f !== v) { ok = false; break; }
      f = v;
    }
    if (ok && (!may || may(f))) return [r * S + s, (r + 1) * S + s, (r + 2) * S + s];
  }
  return null;
}

// Dreier abräumen, Linie nachrollen lassen, auftauen, bis Ruhe ist.
// log sammelt Phasen: {falls:[[von,nach]], thaws:[zelle], pops:[[z,z,z]], wilds:[zelle]}
export const blocked = (c, R, S) => { for (let s = 0; s < S; s++) if (triple(c, R, S, s)) return true; return false; };

export function settle(c, R, S, log, goal) {
  let roll = []; // Linien, in denen gerade abgeräumt wurde: nur dort rollt es nach
  for (;;) {
    const falls = log ? [] : null;
    for (const s of roll) {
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
    roll = [];
    const thaws = [], pops = [], wilds = [];
    for (let i = 0; i < c.length; i++) {
      if (c[i] & ICE && ((i >= S && match(c[i], c[i - S])) || (i + S < c.length && match(c[i], c[i + S])))) thaws.push(i);
    }
    for (const i of thaws) c[i] &= 15;
    const may = gate(c, goal);
    for (let s = 0; s < S; s++) {
      const t = triple(c, R, S, s, may);
      if (!t) continue;
      let f = 0, w = 0;
      for (const i of t) { if (c[i] === WILD) w++; else f = c[i]; c[i] = 0; }
      pops.push(t); roll.push(s);
      if (w && f) { // Regenbogen "falsch" benutzt: Übrige dieser Farbe werden selbst zum Regenbogen
        let n = 0; for (const v of c) if (col(v) === f) n++;
        for (let i = c.length - 1, k = n % 3; k > 0 && i >= 0; i--) if (col(c[i]) === f) { c[i] = WILD | (c[i] & ICE); wilds.push(i); k--; }
      }
    }
    if (log && (falls.length || thaws.length || pops.length)) log.push({ falls, thaws, pops, wilds });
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
  return settle(c, R, S, log, lv.goal);
}

// oberster freier Platz einer Linie (ohne Zelle skip), -1 wenn voll
export function landing(c, R, S, t, skip = -1) {
  let r = R - 1;
  if (c[r * S + t] && r * S + t !== skip) return -1;
  while (r > 0 && (!c[(r - 1) * S + t] || (r - 1) * S + t === skip)) r--;
  return r * S + t;
}
export function lift(cells, lv, from, t, log) {
  const c = cells.slice(), to = landing(c, lv.R, lv.S, t, from), v = c[from];
  c[from] = 0; c[to] = v & 15;
  return settle(c, lv.R, lv.S, log, lv.goal);
}
// Boss-Ringe {auto: felder} drehen sich nach jedem Zug selbst weiter
export function auto(c, lv, log) {
  if (!lv.boss || solved(c)) return c;
  const a = []; lv.rings.forEach((t, r) => { if (t && t.auto) { spin(c, lv.S, r, t.auto); a.push([r, t.auto]); } });
  if (log) log.push({ falls: [], thaws: [], pops: [], wilds: [], auto: a });
  return settle(c, lv.R, lv.S, log, lv.goal);
}
export const act = (c, lv, m, log) => auto(m[0] === -2 ? nudge(c, lv, m[1], log) : m[0] < 0 ? lift(c, lv, m[1], m[2], log) : turn(c, lv, m[0], m[1], log), lv, log);

// Murmel mit Lücke darunter die Linie hinabrollen lassen
export function below(c, S, i) { let to = i; while (to >= S && !c[to - S]) to -= S; return to; }
export function nudge(cells, lv, i, log) {
  const c = cells.slice(), to = below(c, lv.S, i); c[to] = c[i]; if (to !== i) c[i] = 0;
  return settle(c, lv.R, lv.S, log, lv.goal);
}

function lifts(c, lv) {
  const { R, S } = lv, m = [];
  for (let s = 0; s < S; s++) if (c[s] && !(c[s] & ICE)) for (let t = 0; t < S; t++) {
    const to = landing(c, R, S, t, s); if (to >= S) m.push([-1, s, t]);
  }
  for (let i = S; i < c.length; i++) if (c[i] && !(c[i] & ICE) && !c[i - S]) m.push([-2, i]);
  return m;
}

export function moves(lv) {
  const m = [], half = lv.S / 2;
  for (let r = 0; r < lv.R; r++) {
    const t = lv.rings[r];
    if (t && (t.auto || t.g < r)) continue;
    if (t === 1) { m.push([r, 1], [r, -1]); continue; }
    for (let k = 1; k < lv.S; k++) m.push([r, k > half ? k - lv.S : k]);
  }
  return m;
}

export const solved = c => c.every(v => !v);

function score(c, R, S) {
  let n = 0, pair = 0, flat = 0;
  for (let i = 0; i < c.length; i++) {
    const v = c[i];
    if (!v) continue;
    n++; if (i < S) flat++;
    if (v & ICE) n += .6;
    if (i >= S && match(v, c[i - S])) pair++;
  }
  return n - pair * 1.1 + Math.max(0, flat - n / 3) * .3;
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

// nichts abgeräumt und nichts aufgetaut?
const still = (a, b) => { let n = 0; for (let i = 0; i < a.length; i++) n += (a[i] ? 1 : 0) + (a[i] & ICE) - (b[i] ? 1 : 0) - (b[i] & ICE); return n === 0; };

// Strahlensuche; bei kleiner Tiefe vollständig. Liefert Zugliste oder null.
export function solve(cells, lv, width = 500, maxDepth = 40, tap = true, last = -1) {
  const { R, S } = lv;
  if (solved(cells)) return [];
  const ms = moves(lv), seen = new Set([key(cells, R, S)]);
  let layer = [{ c: cells, p: null, m: null, q: last }];
  for (let d = 0; d < maxDepth; d++) {
    const next = [];
    for (const n of layer) for (const m of tap ? ms.concat(lifts(n.c, lv)) : ms) {
      if (lv.boss && m[0] >= 0 && m[0] === n.q) continue; // wäre nur ein Nachbessern des letzten Zugs
      const c = act(n.c, lv, m);
      const node = { c, p: n, m, q: -1 };
      if (lv.boss && m[0] >= 0 && still(n.c, c)) node.q = m[0];
      if (solved(c)) { const path = []; for (let x = node; x.m; x = x.p) path.unshift(x.m); return path; }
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
