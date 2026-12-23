import { T, makeKit, COLORS, NAMES, STEP, WIDE, RIN, BALL, WORLDS } from './scene.js';
import { act, auto, below, blocked, turn, landing, settle, spin, solve, solved, ICE, WILD } from './core.js';
import { LEVELS } from './levels.js';
import { B, entry, make, step, done } from './galton.js';
import * as snd from './sound.js';

const $ = i => document.getElementById(i), TAU = Math.PI * 2;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- Spielstand ---------- */
const KEY = 'marble-attaq-1';
const save = { lvl: 1, best: 0, stars: {}, pts: 0, won: 0, tip: 5, mag: 2, ray: 2, snd: true, sym: false, bar: false, lens: false, seen: {} };
try { Object.assign(save, JSON.parse(localStorage.getItem(KEY)) || {}); } catch { }
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { } };
snd.sound.on = save.snd;
const JOKER = 500; // Punkte je Joker
const PRIZE = [['tip', 'Tipp'], ['mag', 'Magnet'], ['tip', 'Tipp'], ['ray', 'Röntgen']];

/* ---------- Bühne ---------- */
let gl;
try { gl = new T.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' }); }
catch (e) { $('load').textContent = 'Dieses Gerät zeigt hier kein 3D an. Bitte einen anderen Browser versuchen.'; throw e; }
gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFShadowMap;
gl.toneMapping = T.NeutralToneMapping; gl.toneMappingExposure = 1.05;
const scene = new T.Scene(), cam = new T.PerspectiveCamera(28, 1, .5, 200), kit = makeKit(gl);
scene.environment = kit.env; scene.environmentIntensity = .75; scene.background = new T.Color(WORLDS[0]);
const sun = new T.DirectionalLight('#fff1d8', 2.5), hemi = new T.HemisphereLight('#ffffff', '#c98d62', .7);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .03; sun.shadow.radius = 4;
Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 50 });
scene.add(sun, sun.target, hemi);
const floor = new T.Mesh(new T.PlaneGeometry(80, 80), new T.ShadowMaterial({ opacity: .28 }));
floor.rotation.x = -Math.PI / 2; floor.position.y = -.66; floor.receiveShadow = true; scene.add(floor);

let boardG = null;

/* ---------- Tweens und Bild ---------- */
let tweens = [], dirty = 3, drag = null, preview = null, pend = null, galton = null, clock = 0;
const eio = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2, eo = t => 1 - Math.pow(1 - t, 3);
const back = t => 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2);
const tw = (ms, fn, ease = eio, wait = 0) => new Promise(ok => tweens.push({ t: -wait, ms: calm ? ms * .4 : ms, fn, ease, ok }));
const pause = ms => tw(ms, () => { });
function advance(ms) {
  clock += ms;
  const now = tweens; tweens = [];
  for (const w of now) {
    w.t += ms; if (w.t < 0) { tweens.push(w); continue; }
    const k = Math.min(1, w.t / w.ms); w.fn(w.ease(k)); if (k < 1) tweens.push(w); else w.ok();
  }
  if (preview) showPreview(ms);
  if (pend) stepPend(ms);
  if (galton) stepGalton(ms);
}
let prev = 0, manual = !!window.handbetrieb;
function frame(t) {
  requestAnimationFrame(frame);
  const ms = Math.min(50, t - prev); prev = t; if (manual) return;
  const busy = tweens.length || pend || drag || preview || galton;
  if (busy) dirty = 3; advance(ms);
  if (dirty > 0) { dirty--; gl.render(scene, cam); if (lens) drawLens(); }
}

/* ---------- Kamera ---------- */
const view = { mix: 0 }; // 0 = Turm, 1 = Galtonbrett
function pose(cx, cy, cz, hw, hh, elev, top, bot) {
  const W = innerWidth, H = innerHeight, t = Math.tan(cam.fov * Math.PI / 360), free = Math.max(.3, (H - top - bot) / H);
  const d = Math.max(hh / (t * free), hw / (t * W / H * .97)), up = [Math.cos(elev), -Math.sin(elev)];
  const off = -((bot - top) / 2 / H) * 2 * d * t;
  const tg = new T.Vector3(cx, cy + up[0] * off, cz + up[1] * off);
  return { tg, p: new T.Vector3(tg.x, tg.y + Math.sin(elev) * d, tg.z + Math.cos(elev) * d) };
}
function camera() {
  const R = game ? game.lv.R : 4, o = RIN + (R - .5) * WIDE + .85, small = innerHeight < 520;
  const a = pose(0, R * STEP * .3, 0, o * 1.005, o * .95 + R * STEP * .2, innerHeight > innerWidth ? 1.2 : 1.06, small ? 62 : 72, (small ? 70 : 100) + (save.bar ? small ? 50 : 74 : 0));
  const hh = (B.rows * B.dy + B.deep + 2.9) / 2, b = pose(0, B.y0 + (B.rows * B.dy + 1.6 - B.deep) / 2, 0, B.n * B.dx / 2 + .6, hh, .1, 122, 24);
  const m = view.mix, p = a.p.lerp(b.p, m), g = a.tg.lerp(b.tg, m);
  cam.position.copy(p); cam.lookAt(g); cam.updateMatrixWorld();
  const s = 1 - m; sun.position.set(-7, 16 * s + 6 * m + g.y, 6 + 10 * m); sun.target.position.copy(g); sun.target.updateMatrixWorld();
  dirty = 3;
}
function resize() {
  const W = innerWidth, H = innerHeight; if (!W || !H) return;
  gl.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); gl.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix(); camera();
}
addEventListener('resize', resize);
const lum = c => { const k = new T.Color(c); return k.r * .3 + k.g * .6 + k.b * .1; };
function world(n) {
  const c = WORLDS[Math.floor((n - 1) / 10) % WORLDS.length], a = scene.background.clone(), b = new T.Color(c), dark = lum(c) < .12;
  document.documentElement.style.setProperty('--bg', c);
  const e = scene.environmentIntensity, e2 = dark ? .6 : .75;
  tw(700, k => { scene.background.copy(a).lerp(b, k); scene.environmentIntensity = e + (e2 - e) * k; });
}

/* ---------- Level ---------- */
let kr = 0; // gewählter Ring für Knöpfe und Tasten
let game = null, busy = false, magnet = null, run = 0;
function level(n) { // ab 101: gespiegelte, umgefärbte Fassungen der schweren Level
  if (n <= LEVELS.length) return LEVELS[n - 1];
  const l = LEVELS[60 + (n * 17) % 40], S = l.S, mir = n % 2, p = [1, 2, 3, 4, 5, 6, 7]; let q = n * 7919;
  for (let i = 6; i > 0; i--) { q = (q * 48271) % 2147483647; const j = q % (i + 1);[p[i], p[j]] = [p[j], p[i]]; }
  const c = l.c.map((v, i) => { const s = i % S, w = l.c[i - s + (mir ? (S - s) % S : s)], f = w & 15; return w ? (f < 9 ? p[f - 1] : f) | (w & ICE) : 0; });
  const rings = mir ? l.rings.map(t => t && t.auto ? { auto: -t.auto } : t) : l.rings, goal = l.goal && { ...l.goal, f: p[l.goal.f - 1] };
  return { ...l, c, rings, goal, hide: l.hide.map(i => i - i % S + (mir ? (S - i % S) % S : i % S)), sol: l.sol.map(([r, a, b]) => !mir ? [r, a, b] : r < 0 ? [-1, (S - a) % S, (S - b) % S] : [r, -a]) };
}
const rad = r => RIN + (game.lv.R - 1 - r) * WIDE;
const yOf = r => (r + 1) * STEP + BALL - .1;
function place(m, r, a) { m.position.set(Math.sin(a) * rad(r), yOf(r), Math.cos(a) * rad(r)); }
function cellPos(i) { const S = game.lv.S, r = Math.floor(i / S), a = (i % S) / S * TAU; return new T.Vector3(Math.sin(a) * rad(r), yOf(r), Math.cos(a) * rad(r)); }
function roll(m, dx, dz) { const d = Math.hypot(dx, dz); if (d > 1e-4) m.userData.m.rotateOnWorldAxis(new T.Vector3(dz / d, 0, -dx / d), d / BALL); }
function gutterPos(j) { const g = game.base.userData.gutter, a = .22 + j * .56 / g; return new T.Vector3(Math.sin(a) * g, .02, Math.cos(a) * g); }

function clear() {
  if (!game) return;
  scene.remove(game.root); game.root.traverse(o => { if (o.isInstancedMesh) o.dispose(); if (o.geometry && o.geometry.type !== 'SphereGeometry' && o.geometry.type !== 'IcosahedronGeometry' && !o.isSprite) o.geometry.dispose(); });
}
async function start(n) {
  const my = ++run; tweens = []; galton = preview = drag = null; setLens(null); pend = null; endMagnet(); clear(); view.mix = 0; $('score').hidden = true; document.body.classList.remove('away');
  if (boardG) { scene.remove(boardG); boardG = null; }
  const lv = level(n); save.lvl = n; keep();
  game = { n, lv, c: lv.c.slice(), id: [], out: [], moves: 0, hist: [], path: lv.sol.slice(), rings: [], root: new T.Group(), over: false };
  phase();
  const { R, S, root } = Object.assign(game, { R: lv.R, S: lv.S });
  game.base = kit.base(R); root.add(game.base);
  for (let r = 0; r < R; r++) { const g = kit.ring(r, R, S, lv.rings[r]); game.rings.push(g); root.add(g); }
  root.add(kit.knob(R));
  game.id = lv.c.map((v, i) => { if (!v) return null; const m = kit.marble(v, save.sym); if (lv.hide.includes(i)) { m.userData.hidden = true; kit.look(m, save.sym); } root.add(m); return m; });
  scene.add(root); world(n); camera(); hud(); layout(); busy = true;
  game.rings.forEach((g, r) => { const y = g.position.y; tw(520, k => { g.position.y = y + (1 - k) * 5; g.rotation.y = (1 - k) * (r % 2 ? 1.6 : -1.6); g.scale.setScalar(.6 + .4 * k); }, eo, r * 60); g.position.y = y + 5; g.scale.setScalar(.6); });
  const last = game.id.map((m, i) => { if (!m) return; const p = cellPos(i); m.position.set(p.x, 14, p.z); m.visible = false; return tw(420, k => { m.visible = true; m.position.y = p.y + (1 - k) * 9; }, t => { const q = t * 1.35; return q < 1 ? q * q : 1 - .12 * Math.sin((q - 1) / .35 * Math.PI); }, 380 + (i % S) * 45 + Math.floor(i / S) * 35); });
  await Promise.all(last.filter(Boolean)); if (my !== run) return; snd.clack(); busy = false; intro(n);
}

const NEWS = {
  1: ['Dreh die Ringe', 'Liegen drei gleiche Farben in einer Linie von innen nach außen, rollen sie in die Rinne. Räum den ganzen Turm leer.'],
  2: ['Nachrollen', 'Beim Drehen hält jeder Ring seine Murmeln fest. Erst wenn ein Dreier abrollt, rutschen die Murmeln dieser Linie nach. Wer die Reihenfolge klug wählt, kommt nur mit Drehen aus.'],
  8: ['Zwei Notgriffe', 'Du kommst nicht weiter? Tippe eine Murmel mit Lücke darunter an, dann rollt sie hinab (1 Zug). Aus dem äußeren Ring kannst du Murmeln antippen und auf eine andere Linie heben (2 Züge). So bleibst du nie stecken.'],
  11: ['Rostiger Ring', 'Der rostbraune Ring klemmt. Er schafft pro Zug nur ein Feld.'],
  21: ['Eismurmel', 'Eingefrorene Murmeln rollen nicht nach. Eine gleiche Farbe direkt daneben in der Linie taut sie auf.'],
  31: ['Regenbogenmurmel', 'Sie passt zu jeder Farbe. Bleibt dadurch von einer Farbe etwas übrig, wird diese Murmel selbst zum Regenbogen.'],
  41: ['Verdeckte Murmeln', 'Graue Murmeln zeigen ihre Farbe erst, wenn sie rollen oder neben ihrer eigenen Farbe in der Linie liegen. Der Röntgenblick deckt alle sofort auf.'],
  51: ['Zahnräder', 'Die beiden Messingringe greifen ineinander: Drehst du einen, dreht der andere gegenläufig mit.']
};
const BOSSES = ['Der Dickkopf', 'Der Querulant', 'Der Kreisel', 'Der Krebs', 'Der Springer', 'Der Nachtwächter', 'Der Mahlstrom', 'Der Rückwärtsgang', 'Die Zwillinge', 'Der Großmeister'];
const bossName = n => BOSSES[(Math.ceil(n / 10) - 1) % BOSSES.length];
function intro(n) {
  const lv = game.lv, go = '<div class="row"><button class="go" data-a="close">Los geht’s</button></div>';
  if (lv.boss) {
    if (save.seen['boss' + n]) return; save.seen['boss' + n] = 1; keep(); const a = lv.rings.filter(t => t && t.auto), two = a.length > 1, w = Math.abs(a[0].auto) > 1 ? 'zwei Felder' : 'ein Feld';
    return card(`<h2>${bossName(n)}</h2><p>${two ? `Die schwarzen Ringe lassen sich nicht greifen. Nach jedem deiner Züge springen sie ${w} weiter, und zwar gegeneinander.` : `Der schwarze Ring lässt sich nicht greifen. Nach jedem deiner Züge springt er ${w} weiter.`} Die goldenen Pfeile zeigen, wohin.</p>${lv.goal ? `<p>Außerdem: ${NAMES[lv.goal.f]} rollt erst ganz zum Schluss.</p>` : ''}${save.stars[n] ? '' : '<p>Als Beute gibt es einen Magneten extra.</p>'}${go}`);
  }
  if (lv.goal && !save.seen[lv.goal.last ? 'zuletzt' : 'zuerst']) {
    save.seen[lv.goal.last ? 'zuletzt' : 'zuerst'] = 1; keep(); const f = NAMES[lv.goal.f];
    return card(lv.goal.last ? `<h2>${f} zuletzt</h2><p>In diesem Turm rollt ${f} erst, wenn alle anderen Farben weg sind. Ein fertiger Dreier in ${f} bleibt so lange liegen und versperrt seine Linie.</p>${go}` : `<h2>${f} zuerst</h2><p>In diesem Turm muss ${f} komplett weg, bevor andere Farben rollen. Fertige Dreier warten so lange und rollen danach von selbst ab.</p>${go}`);
  }
  const k = n === 2 || n === 8 ? 'neu' + n : n; if (!NEWS[n] || save.seen[k]) return; save.seen[k] = 1; keep();
  card(`<h2>${NEWS[n][0]}</h2><p>${NEWS[n][1]}</p>${go}`);
}

/* ---------- Züge ---------- */
// Seit dem letzten Abräumen zählt nur, wie weit jeder Ring am Ende verdreht ist.
// Zurückdrehen und Nachbessern kosten deshalb nichts.
function phase() { game.ph = { m: game.moves, net: Array(game.lv.R).fill(0), path: game.path }; }
function twist(r, k) {
  const t = partner(r), S = game.S, ph = game.ph; if (t && t.g < r) { k *= t.d; r = t.g; }
  ph.net[r] = (((ph.net[r] + k) % S) + S) % S;
  game.moves = ph.m + ph.net.reduce((a, n, i) => a + (n ? game.lv.rings[i] === 1 ? Math.min(n, S - n) : 1 : 0), 0);
}
const snap = () => ({ c: game.c.slice(), id: game.id.slice(), out: game.out.slice(), col: game.id.map(m => m ? m.userData.f : 0), ice: game.id.map(m => m && m.userData.ice ? 1 : 0), path: game.path, moves: game.moves, ph: { ...game.ph, net: game.ph.net.slice() } });
const partner = r => { const t = game.lv.rings[r]; return t && t.g !== undefined ? t : null; };
function turnView(r, a) { // Ring samt Murmeln live um Winkel a drehen
  const S = game.S, one = (q, w) => {
    game.rings[q].rotation.y = w;
    for (let s = 0; s < S; s++) { const m = game.id[q * S + s]; if (m && m !== magnet?.m) { const x = m.position.x, z = m.position.z; place(m, q, s / S * TAU + w); roll(m, m.position.x - x, m.position.z - z); } }
  };
  one(r, a); const p = partner(r); if (p) one(p.g, a * p.d);
}
async function commit(r, k, from) {
  const S = game.S, my = run; stopPreview(); busy = true;
  const to = k * TAU / S;
  await tw(Math.max(90, Math.min(420, Math.abs(to - from) * 260)), t => turnView(r, from + (to - from) * t), back);
  if (my !== run) return; turnView(r, to); snd.tick(); const L = game.last;
  const n = ((k % S) + S) % S; if (!n) { turnView(r, 0); busy = false; return; }
  if (game.lv.boss) return bossTurn(r, n, L);
  game.hist.push(snap()); const was = game.moves; twist(r, k);
  const kk = n > S / 2 ? n - S : n, p0 = game.path && game.path[0], home = game.ph.net.every(v => !v);
  game.path = home ? game.ph.path : p0 && p0[0] === r && ((p0[1] - kk) % S === 0) ? game.path.slice(1) : null;
  const log = [], c = act(game.c, game.lv, [r, k], log);
  if (log.length) phase(); else if (game.moves < was && !save.seen.frei) { save.seen.frei = 1; keep(); toast('Zurückgedreht: Das zählt nicht als Zug.', 3500); }
  spin(game.id, S, r, k); const p = partner(r); if (p) spin(game.id, S, p.g, k * p.d);
  game.rings.forEach(g => g.rotation.y = 0);
  game.c = c; hud(); await play(log, my);
}
const quiet = log => !log.some(p => p.pops.length || p.thaws.length);
// Im Boss-Turm zählt jeder Ringwechsel, weil der Boss-Ring mitzieht. Wer denselben
// Ring nochmals bewegt, bessert nur den letzten Zug nach; ganz zurück hebt ihn auf.
async function bossTurn(r, n, L) {
  const S = game.S, my = run, again = L && L.r === r, log = []; let c;
  const net = again ? (L.n + n) % S : n;
  if (again && !net) { spin(game.id, S, r, n); game.rings[r].rotation.y = 0; busy = false; if (!save.seen.frei) { save.seen.frei = 1; keep(); toast('Zurückgedreht: Das zählt nicht als Zug.', 3500); } return undo(); }
  if (again) { c = turn(game.c, game.lv, r, n, log); game.path = null; }
  else {
    game.hist.push(snap()); game.moves++; const p0 = game.path && game.path[0];
    game.path = p0 && p0[0] === r && (p0[1] - n) % S === 0 ? game.path.slice(1) : null; c = act(game.c, game.lv, [r, n], log);
  }
  phase(); spin(game.id, S, r, n); game.rings[r].rotation.y = 0; game.c = c; game.last = quiet(log) ? { r, n: net } : null; hud(); await play(log, my);
}
async function play(log, my) {
  const S = game.S; let chain = 0; reveal();
  for (const ph of log) {
    if (ph.auto) { // Boss-Ring zieht weiter
      snd.boss(); await tw(430, k => ph.auto.forEach(([r, d]) => turnView(r, d * TAU / S * k)), back); if (my !== run) return;
      for (const [r, d] of ph.auto) { spin(game.id, S, r, d); game.rings[r].rotation.y = 0; } reveal(); continue;
    }
    const jobs = [];
    for (const [a, b] of ph.falls) {
      const m = game.id[a]; game.id[a] = null; game.id[b] = m; const p = m.position.clone(), q = cellPos(b), n = Math.floor(a / S) - Math.floor(b / S);
      if (m.userData.hidden) show(m);
      jobs.push(tw(130 + 110 * n, k => { const x = m.position.x, z = m.position.z; m.position.lerpVectors(p, q, k); m.position.y += Math.abs(Math.sin(k * Math.PI * n)) * .16; roll(m, m.position.x - x, m.position.z - z); }, t => t * t * (1.6 - .6 * t)).then(() => snd.clack()));
    }
    await Promise.all(jobs); if (my !== run) return; reveal();
    for (const i of ph.thaws) { const m = game.id[i], e = m.userData.ice; if (!e) continue; m.userData.ice = null; snd.crack(); tw(320, k => { e.scale.setScalar(1 + k * .7); e.rotation.y += .1; if (k === 1) m.remove(e); }, eo); }
    if (ph.thaws.length) await pause(220); if (my !== run) return;
    const lift = [];
    for (const i of ph.wilds) if (game.id[i]) game.id[i].userData.f = WILD;
    for (const t of ph.pops) {
      snd.pop(chain++); const ms = t.map(i => { const m = game.id[i]; game.id[i] = null; if (m.userData.hidden) show(m); return m; });
      ms.forEach((m, j) => { const p = m.position.clone(); lift.push(tw(240, k => { m.position.y = p.y + Math.sin(k * Math.PI / 2) * .55; m.scale.setScalar(1 + .22 * Math.sin(k * Math.PI)); }, eo, j * 50).then(() => {
        const g = game.out.length; game.out.push(m); m.userData.s.visible = false; const a = m.position.clone(), q = gutterPos(g), a0 = Math.atan2(a.x, a.z), r0 = Math.hypot(a.x, a.z), r1 = Math.hypot(q.x, q.z); let a1 = Math.atan2(q.x, q.z); while (a1 - a0 > Math.PI) a1 -= TAU; while (a1 - a0 < -Math.PI) a1 += TAU;
        m.userData.fly = tw(620, k => { if (m.userData.gone) return; const w = a0 + (a1 - a0) * k, rr = r0 + (r1 - r0) * k, x = m.position.x, z = m.position.z; m.position.set(Math.sin(w) * rr, a.y + (q.y - a.y) * k * k + Math.sin(k * Math.PI) * 1.1, Math.cos(w) * rr); m.scale.setScalar(1 - .38 * k); roll(m, m.position.x - x, m.position.z - z); }).then(() => snd.clack());
      })); });
    }
    await Promise.all(lift); if (my !== run) return;
    for (const i of ph.wilds) { const m = game.id[i]; if (m) { show(m); toast('Der Regenbogen wandert weiter.'); } }
  }
  if (chain > 1) toast(chain > 2 ? `Kette aus ${chain}! Herrlich.` : 'Doppelt abgeräumt!');
  busy = false; if (solved(game.c)) return win(my); hud();
  if (game.lv.goal && blocked(game.c, game.R, S)) toast(game.lv.goal.last ? `${NAMES[game.lv.goal.f]} rollt erst ganz zum Schluss.` : `Erst muss ${NAMES[game.lv.goal.f]} weg, dann rollt der Rest.`, 3000);
}
function show(m) { m.userData.hidden = false; kit.look(m, save.sym); tw(300, k => m.scale.setScalar(1 + .3 * Math.sin(k * Math.PI)), eo); }
function reveal() {
  const S = game.S, f = i => game.c0[i] ? game.c0[i] : 0; game.c0 = game.id.map(m => m ? m.userData.f : 0);
  game.id.forEach((m, i) => { if (m && m.userData.hidden && (f(i - S) === m.userData.f || f(i + S) === m.userData.f)) show(m); });
}
function undo(steps = 1) {
  if (pend) return stopPreview(); // noch nicht gewertete Drehung verwerfen
  if (busy || !game || !game.hist.length) return; endMagnet(); stopPreview();
  let h; while (steps-- && game.hist.length) { h = game.hist.pop(); game.moves = h.moves; game.ph = h.ph; }
  const was = new Set(game.out); game.c = h.c; game.id = h.id; game.out = h.out; game.path = h.path; game.last = null; busy = true; const my = run;
  const j = h.id.map((m, i) => {
    if (!m) return; const p = m.position.clone(), q = cellPos(i), s = m.scale.x, fly = was.has(m);
    if (m.userData.f !== h.col[i]) { m.userData.f = h.col[i]; kit.look(m, save.sym); }
    if (fly) { m.userData.gone = true; kit.look(m, save.sym); }
    if (h.ice[i] && !m.userData.ice) { const t = kit.marble(m.userData.f | ICE, false).userData.ice; m.add(t); m.userData.ice = t; }
    if (p.distanceTo(q) < .01 && s === 1) return;
    return tw(fly ? 420 : 260, k => { m.position.lerpVectors(p, q, k); m.position.y += Math.sin(k * Math.PI) * (fly ? 1.4 : .5); m.scale.setScalar(s + (1 - s) * k); });
  });
  snd.tick(); hud(); return Promise.all(j).then(() => { h.id.forEach(m => m && (m.userData.gone = false)); if (my === run) busy = false; });
}

/* ---------- Hilfen ---------- */
function stopPreview() { if (pend) { const r = pend.r; pend = null; turnView(r, 0); } if (!preview) return; const p = preview; preview = null; if (p.m) { p.m.position.copy(p.a); mark(null); } else turnView(p.r, 0); glow(-1); }
function showPreview(ms) { // Ring macht den Zug vor, bis der Spieler zugreift
  const p = preview; p.t += ms; const c = p.t % 2100, k = c < 900 ? eio(c / 900) : c < 1450 ? 1 : c < 1800 ? 1 - eio((c - 1450) / 350) : 0;
  if (p.m) { p.m.position.lerpVectors(p.a, p.b, k); p.m.position.y += Math.sin(k * Math.PI) * 1.5; return; }
  turnView(p.r, p.k * TAU / game.S * k); glow(p.r, .3 + .2 * Math.sin(p.t / 180));
}
function glow(r, o = .28) {
  if (save.bar) { if (r < 0 && !game.over) { r = kr = Math.min(kr, game.R - 1); o = .34; } else if (r >= 0 && o > .2) kr = r; bar(); }
  const p = r >= 0 && partner(r); game.rings.forEach((g, i) => g.userData.glow.material.opacity = i === r ? o : p && p.g === i ? o * .7 : 0); dirty = 3; }
function hint() {
  if (pend) stopPreview();
  if (busy || preview || game.over) return; endMagnet();
  if (save.tip < 1) return toast('Keine Tipps mehr. Neue gibt es am Galtonbrett.');
  busy = true; const my = run; toast('Ich schaue …', 900);
  setTimeout(() => {
    if (my !== run) return; busy = false; let path = game.path;
    if (!path || !path.length) { const l = game.last ? game.last.r : -1; path = solve(game.c, game.lv, 100, 24, false, l) || solve(game.c, game.lv, 70, 40, true, l) || solve(game.c, game.lv, 260, 40, true, l); }
    if (!path) return toast('Hier fällt mir nichts ein. Geh einen Zug zurück und frag noch mal.', 4000);
    game.path = path; save.tip--; keep(); hud(); const [r, k, to] = path[0];
    if (r === -2) { const q = below(game.c, game.S, k), m = game.id[k]; preview = { m, a: m.position.clone(), b: cellPos(q), t: 0 }; mark([q]); return toast('Tippe diese Murmel an, dann rollt sie nach unten.', 6000); }
    if (r < 0) {
      const cell = landing(game.c, game.R, game.S, to, k), m = game.id[k]; preview = { m, a: m.position.clone(), b: cellPos(cell), t: 0 }; mark([cell]);
      return toast('Heb diese Murmel aus dem äußeren Ring auf die markierte Stelle.', 6000);
    }
    preview = { r, k, t: 0 };
    const nr = game.R - r; toast(`${nr === 1 ? 'Innerster Ring' : r === 0 ? 'Äußerster Ring' : nr + '. Ring von innen'}: ${Math.abs(k)} ${Math.abs(k) === 1 ? 'Feld' : 'Felder'} ${k > 0 ? 'gegen den' : 'im'} Uhrzeigersinn`, 6000);
  }, 60);
}
// Heben (äußerer Ring, 1 Zug, immer da) und Magnet (jede Murmel, Joker, kein Zug)
let marks = null;
function mark(cells) {
  if (marks) { game.root.remove(marks); marks = null; }
  if (cells) { marks = new T.Group(); for (const i of cells) { const m = new T.Mesh(markG, markM); m.position.copy(cellPos(i)); m.position.y -= BALL * .55; m.rotation.x = -Math.PI / 2; marks.add(m); } game.root.add(marks); }
  dirty = 3;
}
const markG = new T.TorusGeometry(.36, .055, 8, 32), markM = new T.MeshBasicMaterial({ color: '#ffffff' });
const spots = i => Array.from({ length: game.S }, (_, t) => landing(game.c, game.R, game.S, t, i)).filter(q => q >= 0 && q !== i);
function arm(lift) {
  if (magnet) { const same = magnet.lift === lift; endMagnet(); if (same) return; }
  if (busy || game.over) return; stopPreview();
  if (!lift && save.mag < 1) return toast('Kein Magnet mehr. Neue gibt es am Galtonbrett.');
  magnet = { m: null, lift }; $(lift ? 'bLift' : 'bMag').classList.add('on'); if (lift) glow(0, .35);
  toast(lift ? 'Tippe eine Murmel im äußeren Ring an. Heben kostet 2 Züge.' : 'Tippe irgendeine Murmel an. Der Magnet kostet keinen Zug.', 6000);
}
async function rollDown(i) { // Murmel mit Lücke darunter antippen
  const S = game.S, m = game.id[i], to = m.userData.ice ? i : below(game.c, S, i), my = run;
  if (to === i) return toast(m.userData.ice ? 'Die Murmel ist festgefroren.' : 'Hier ist kein Platz zum Rollen. Zum Drehen den Ring ziehen.', 3000);
  busy = true; game.hist.push(snap()); game.moves++; const p0 = game.path && game.path[0]; game.path = p0 && p0[0] === -2 && p0[1] === i ? game.path.slice(1) : null; phase();
  game.c = game.c.slice(); game.c[to] = game.c[i]; game.c[i] = 0; game.id[to] = m; game.id[i] = null; if (m.userData.hidden) show(m); hud();
  const n = Math.floor(i / S) - Math.floor(to / S), p = m.position.clone(), q = cellPos(to);
  await tw(130 + 110 * n, k => { const x = m.position.x, z = m.position.z; m.position.lerpVectors(p, q, k); m.position.y += Math.abs(Math.sin(k * Math.PI * n)) * .16; roll(m, m.position.x - x, m.position.z - z); }, t => t * t);
  if (my !== run) return; snd.clack(); const log = []; settle(game.c, game.R, S, log, game.lv.goal); auto(game.c, game.lv, log); game.last = null; await play(log, my);
}
function endMagnet() {
  $('bMag').classList.remove('on'); $('bLift').classList.remove('on'); if (!magnet) return; const { m, i } = magnet; magnet = null; mark(null); glow(-1); $('toast').classList.remove('show');
  if (m) { const p = m.position.clone(), q = cellPos(i); tw(200, k => m.position.lerpVectors(p, q, k)); }
}
async function magnetTap(cell, slot) {
  const S = game.S, R = game.R, lift = magnet.lift;
  if (!magnet.m) {
    if (cell < 0 || !game.id[cell]) return toast('Tippe direkt auf eine Murmel.', 3000);
    if (lift && cell >= S) return toast('Anheben geht nur aus dem äußeren Ring. Für die anderen gibt es den Magneten.', 3500);
    const t = spots(cell); if (!t.length) { snd.nope(); return toast('Noch ist keine Linie frei. Räum erst etwas ab.', 3000); }
    const m = game.id[cell], y = m.position.y; magnet.m = m; magnet.i = cell; snd.tick(); glow(-1); mark(t); $(lift ? 'bLift' : 'bMag').classList.add('on');
    toast('Jetzt die Linie antippen, auf die sie soll.', 6000); return tw(260, k => m.position.y = y + 1.3 * k, back);
  }
  if (cell === magnet.i) return endMagnet();
  const { m, i } = magnet, my = run, to = landing(game.c, R, S, slot, i);
  if (to === i) return endMagnet(); if (to < 0) { snd.nope(); return toast('Diese Linie ist voll. Nimm eine mit weißem Kreis.', 2500); }
  magnet = null; mark(null); $('toast').classList.remove('show'); $('bMag').classList.remove('on'); $('bLift').classList.remove('on'); busy = true;
  game.hist.push(snap()); const p0 = game.path && game.path[0];
  if (lift) { game.moves += 2; game.path = p0 && p0[0] < 0 && p0[1] === i && p0[2] === slot ? game.path.slice(1) : null; } else { save.mag--; keep(); game.path = null; }
  phase();
  game.c = game.c.slice(); game.c[to] = game.c[i] & 15; game.c[i] = 0; game.id[to] = m; game.id[i] = null;
  if (m.userData.ice) { m.remove(m.userData.ice); m.userData.ice = null; } hud();
  const p = m.position.clone(), q = cellPos(to); await tw(420, k => { m.position.lerpVectors(p, q, k); m.position.y += Math.sin(k * Math.PI) * 1.2; });
  if (my !== run) return; snd.clack(); const log = []; settle(game.c, R, S, log, game.lv.goal); if (lift) auto(game.c, game.lv, log); game.last = null; await play(log, my);
}
function ray() {
  if (busy) return; const h = game.id.filter(m => m && m.userData.hidden); if (!h.length) return toast('Hier ist nichts verdeckt.');
  if (save.ray < 1) return toast('Kein Röntgenblick mehr. Neue gibt es am Galtonbrett.');
  save.ray--; keep(); hud(); h.forEach((m, i) => setTimeout(() => show(m), i * 80)); snd.pop(3);
}

/* ---------- Finale am Galtonbrett ---------- */
const limits = () => { const p = game.lv.sol.length; return [p + Math.max(2, Math.round(p * .3)), p + Math.max(5, Math.round(p * .9))]; };
const starsFor = () => { const [a, b] = limits(); return game.moves <= a ? 3 : game.moves <= b ? 2 : 1; };
async function win(my) {
  game.over = true; busy = true; document.body.classList.add('away'); $('toast').classList.remove('show');
  const st = starsFor(); await pause(750); if (my !== run) return; snd.fanfare();
  game.rings.forEach((g, r) => tw(1100, k => g.rotation.y = (r % 2 ? 1 : -1) * k * TAU, eio));
  const ms = game.out.slice(), g0 = game.base.userData.gutter, pos = ms.map(m => Math.atan2(m.position.x, m.position.z));
  await tw(1100, k => ms.forEach((m, i) => { const a = pos[i] + k * k * 5, x = m.position.x, z = m.position.z; m.position.set(Math.sin(a) * g0, .02 + Math.max(0, k - .55) * 4 * Math.abs(Math.sin(k * 9 + i)), Math.cos(a) * g0); roll(m, m.position.x - x, m.position.z - z); }), t => t);
  if (my !== run) return;
  boardG = kit.board(B); boardG.position.y = B.y0; scene.add(boardG); snd.pop(4);
  const from = ms.map(m => m.position.clone());
  await tw(1500, k => { view.mix = k; camera(); ms.forEach((m, i) => { const q = Math.min(1, k * 1.15); m.position.set(from[i].x * (1 - q) + q * entry(i).x, from[i].y * (1 - q) + q * (B.y0 + entry(i).y), from[i].z * (1 - q)); m.scale.setScalar(.62 + (B.r / BALL - .62) * q); }); });
  if (my !== run) return;
  $('score').hidden = false; $('pts').textContent = '0'; $('mult').textContent = st > 1 ? `× ${st} Sterne` : '1 Stern';
  const b = make(ms.length); b.forEach((q, i) => q.m = ms[i]);
  galton = { b, sum: 0, st, my, acc: 0, fast: 1.2, end: 0 };
}
function stepGalton(ms) {
  const G = galton, h = 1 / 240; G.acc += Math.min(ms, 50) * G.fast / 1000;
  const on = { pin: snd.pin, bin: i => { snd.bin(B.val[i]); G.sum += B.val[i]; $('pts').textContent = G.sum * G.st; } };
  while (G.acc > h) { G.acc -= h; step(G.b, h, on); if (done(G.b)) G.end += h; }
  for (const b of G.b) { const p = b.m.position, u = b.m.userData.m; u.rotation.z -= (b.x - p.x) / B.r; u.rotation.x += (p.y - B.y0 - b.y) * .6; p.set(b.x, B.y0 + b.y, 0); }
  if (G.end > .7) { galton = null; finish(G); }
}
const STAR = '<svg viewBox="0 0 24 24" class="CLS"><path d="m12 3 2.800 5.800 6.200.9-4.500 4.400 1.100 6.200L12 17.400l-5.600 2.900 1.100-6.200L3 9.700l6.200-.9Z"/></svg>'.replace(/(\.\d)00/g, '$1');
function finish(G) {
  const pts = G.sum * G.st, n = game.n, old = save.pts, got = [], boss = game.lv.boss, first = boss && !save.stars[n]; if (first) { save.mag++; got.push('Magnet als Boss-Beute'); }
  save.stars[n] = Math.max(save.stars[n] || 0, G.st); save.best = Math.max(save.best, n);
  save.pts += pts; while (save.pts >= JOKER) { save.pts -= JOKER; const p = PRIZE[save.won++ % 4]; save[p[0]]++; got.push(p[1]); }
  save.lvl = n + 1; keep(); const o = game.moves - game.lv.sol.length;
  const won = got.length > (first ? 1 : 0);
  const word = boss ? `${bossName(n)} ${bossName(n) === 'Die Zwillinge' ? 'sind' : 'ist'} besiegt!` : o < 0 ? 'Besser als der Computer!' : o === 0 ? 'So gut wie der Computer!' : G.st === 3 ? 'Stark gelöst!' : 'Turm geräumt!';
  card(`<h2>${word}</h2><div class="stars" aria-label="${G.st} von 3 Sternen">${[1, 2, 3].map(i => STAR.replace('CLS', i <= G.st ? 'on' : '')).join('')}</div>
   <p>Level ${n} mit ${game.moves} Zügen, der Computer braucht ${game.lv.sol.length}. Das Galtonbrett bringt ${pts} Punkte.</p>
   ${got.length ? `<p><b>Neuer Joker: ${got.join(', ')}</b></p>` : ''}<div class="bar"><b id="fill" style="width:${won ? 0 : old / JOKER * 100}%"></b></div><p>Noch ${JOKER - save.pts} Punkte bis zum nächsten Joker</p>
   <div class="row"><button class="alt" data-a="again">Nochmal</button><button class="go" data-a="next">Weiter</button></div>`, true);
  setTimeout(() => { const f = $('fill'); if (f) f.style.width = save.pts / JOKER * 100 + '%'; }, 250); if (got.length) snd.fanfare();
}

/* ---------- Oberfläche ---------- */
let toastT = 0;
function toast(s, ms = 2600) { const t = $('toast'); t.textContent = s; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), ms); }
function hud() {
  $('lvl').textContent = 'Level ' + game.n; $('mv').textContent = game.moves; const st = starsFor(); $('goal').textContent = st > 1 ? '★'.repeat(st) + ' bis ' + limits()[3 - st] : '★';
  for (const [b, k] of [['bHint', 'tip'], ['bMag', 'mag'], ['bRay', 'ray']]) $(b).firstElementChild.textContent = save[k];
  const g = game.lv.goal, open = g && (g.last ? game.c.some(v => v && (v & 15) !== g.f && (v & 15) !== WILD) : game.c.some(v => (v & 15) === g.f)); $('aim').hidden = !open;
  if (open) { $('aim').firstElementChild.style.background = COLORS[g.f]; $('aim').lastElementChild.textContent = `${NAMES[g.f]} ${g.last ? 'zuletzt' : 'zuerst'}`; }
  $('lvl').textContent = (game.lv.boss ? 'Boss ' : 'Level ') + game.n;
  $('bRay').hidden = !game.lv.hide.length; $('bUndo').disabled = !game.hist.length;
}
let sticky = false, focusBack = null;
function card(html, hold = false) { sticky = hold; if ($('veil').hidden) focusBack = document.activeElement; $('card').innerHTML = html; $('veil').hidden = false; $('card').focus(); }
function shut() { $('veil').hidden = true; focusBack?.focus?.(); }
function levels() {
  const open = Math.max(save.best + 3, save.lvl), N = Math.max(LEVELS.length, open);
  card(`<h2>Level</h2><div id="grid">${Array.from({ length: N }, (_, i) => `<button data-a="lvl" data-n="${i + 1}" class="${i + 1 === game.n ? 'cur' : ''}${level(i + 1).boss ? ' boss' : ''}" ${i + 1 > open ? 'disabled' : ''} aria-label="Level ${i + 1}, ${save.stars[i + 1] || 0} Sterne">${i + 1}<small>${'★'.repeat(save.stars[i + 1] || 0)}</small></button>`).join('')}</div><div class="row"><button class="go" data-a="close">Zurück zum Spiel</button></div>`);
  $('grid').querySelector('.cur')?.scrollIntoView({ block: 'center' });
}
function settings() {
  const o = (k, t) => `<button class="opt" data-a="opt" data-k="${k}" aria-pressed="${save[k]}"><span>${t}</span><span>${save[k] ? 'An' : 'Aus'}</span></button>`;
  card(`<h2>Marble Attaq</h2><p>Drei gleiche Farben in einer Linie von innen nach außen rollen ab. Eine Murmel mit Lücke darunter rollt beim Antippen hinab (1 Zug). Aus dem äußeren Ring hebst du Murmeln auf eine andere Linie (2 Züge). Der Magnet hebt jede Murmel und zählt nicht als Zug. Falscher Ring erwischt? Schieb den Finger vor dem Drehen nach innen oder außen. Zurückdrehen kostet nichts. Alle zehn Level wartet ein Boss mit einem Ring, der sich selbst dreht. Am Laptop gehen auch die Pfeiltasten, Z für Zurück, H für Heben und T für Tipp.</p>${o('bar', 'Dreh-Knöpfe unter dem Turm')}${o('lens', 'Lupe über dem Finger')}${o('snd', 'Töne')}${o('sym', 'Symbole auf den Murmeln')}<div class="row"><button class="go" data-a="close">Fertig</button></div>`);
}
$('veil').addEventListener('click', e => {
  if (e.target === $('veil') && !sticky) return shut(); const b = e.target.closest('[data-a]'); if (!b) return; snd.wake(); snd.tick(); const a = b.dataset.a;
  if (a === 'close') shut(); if (a === 'back') { shut(); undo(+b.dataset.n); } if (a === 'again') { shut(); start(game.n); } if (a === 'next') { shut(); start(game.n + 1); } if (a === 'lvl') { shut(); start(+b.dataset.n); }
  if (a === 'opt') { const k = b.dataset.k; save[k] = !save[k]; snd.sound.on = save.snd; snd.wake(); keep(); if (k === 'bar') layout(); [...game.id].forEach(m => m && kit.look(m, save.sym)); dirty = 3; settings(); }
});
$('bLevels').onclick = () => { if (!galton && !game.over) levels(); }; $('bSet').onclick = () => { if (!game.over) settings(); };
$('bUndo').onclick = () => undo(); $('bHint').onclick = hint; $('bMag').onclick = () => arm(false); $('bLift').onclick = () => arm(true); $('bRay').onclick = ray;
$('bNew').onclick = () => { if (!game.over) start(game.n); };

/* ---------- Dreh-Knöpfe und Lupe (beides abschaltbar) ---------- */
function layout() { document.body.classList.toggle('knobs', save.bar); $('bar').hidden = !save.bar; camera(); glow(-1); }
let barKey = '';
function bar() { // Ring 1 ist der innerste
  const k = game.n + '-' + kr; if (k === barKey) return; barKey = k;
  $('rings').innerHTML = Array.from({ length: game.R }, (_, i) => `<button data-r="${game.R - 1 - i}" aria-label="Ring ${i + 1} von innen" aria-pressed="${game.R - 1 - i === kr}" ${game.lv.rings[game.R - 1 - i].auto ? 'disabled' : ''}>${i + 1}</button>`).join('');
}
// Knöpfe und Pfeiltasten drehen erst nur vor. Gewertet wird nach kurzer Ruhe,
// damit der Ring wie beim Ziehen über andere Farben hinweglaufen kann.
function turnBy(k) {
  snd.wake(); if (busy || !game || game.over || galton) return; if (magnet) endMagnet(); if (preview) stopPreview();
  if (game.lv.rings[kr].auto) return stubborn();
  if (pend && pend.r !== kr) return flush();
  pend ??= { r: kr, k: 0, a: 0, t: 0 }; pend.k += k; pend.t = 0; if (game.lv.rings[kr] === 1) pend.k = Math.max(-1, Math.min(1, pend.k)); snd.tick();
}
const stubborn = () => { snd.nope(); toast('Dieser Ring lässt sich nicht greifen. Er dreht sich selbst.', 2600); };
function flush() { if (!pend) return; const p = pend; pend = null; commit(p.r, p.k, p.a); }
function stepPend(ms) {
  const p = pend, z = p.k * TAU / game.S; p.a += (z - p.a) * Math.min(1, ms / 70); p.t += ms; turnView(p.r, p.a); if (p.t > 550) flush();
}
$('rings').addEventListener('click', e => { const b = e.target.closest('[data-r]'); if (!b || game.over) return; snd.wake(); snd.tick(); if (pend) flush(); else if (!busy) stopPreview(); if (magnet) endMagnet(); kr = +b.dataset.r; glow(kr, .34); });
$('bL').onclick = () => turnBy(1); $('bR').onclick = () => turnBy(-1);
let lens = null; const lc = $('lens'), lx = lc.getContext('2d');
function setLens(e) {
  if (!e || !save.lens) { if (lens) { lens = null; lc.hidden = true; } return; }
  lens = { x: e.clientX, y: e.clientY - (e.pointerType === 'touch' ? 6 : 0) }; lc.hidden = false; dirty = 3;
  const w = 150, up = lens.y - w - 48, side = up < 8; // oben kein Platz: neben den Finger
  const x = side ? lens.x + (lens.x > innerWidth / 2 ? -w - 48 : 48) : lens.x - w / 2;
  lc.style.transform = `translate(${Math.max(6, Math.min(innerWidth - w - 6, x))}px,${side ? Math.max(8, lens.y - w / 2) : up}px)`;
}
function drawLens() {
  const q = cv.width / innerWidth, d = 150 / 2.1 * q, n = lc.width; lx.clearRect(0, 0, n, n); lx.fillStyle = WORLDS[Math.floor((game.n - 1) / 10) % WORLDS.length]; lx.fillRect(0, 0, n, n);
  lx.drawImage(cv, lens.x * q - d / 2, lens.y * q - d / 2, d, d, 0, 0, n, n);
  lx.strokeStyle = '#fff'; lx.lineWidth = 4; lx.beginPath(); lx.arc(n / 2, n / 2, 9, 0, 7); lx.stroke();
}

/* ---------- Eingabe ---------- */
const cv = $('view'), rc = new T.Raycaster(), pt = new T.Vector2(), pl = new T.Plane(new T.Vector3(0, 1, 0), 0), hit = new T.Vector3();
function aim(e) { const y = e.clientY - (e.pointerType === 'touch' ? 6 : 0); /* Finger treffen meist etwas zu tief */ pt.set(e.clientX / innerWidth * 2 - 1, 1 - y / innerHeight * 2); rc.setFromCamera(pt, cam); }
function at(y) { pl.constant = -y; return rc.ray.intersectPlane(pl, hit) ? hit : null; }
function pick(e) { // welcher Ring liegt unter dem Finger?
  aim(e); let best = null, bd = .75;
  for (let r = game.R - 1; r >= 0; r--) { const p = at((r + 1) * STEP + .15); if (!p) continue; const d = Math.abs(Math.hypot(p.x, p.z) - rad(r)); if (d < bd) { bd = d; best = { r, a: Math.atan2(p.x, p.z) }; if (d < WIDE / 2) break; } }
  return best;
}
cv.addEventListener('pointerdown', e => {
  snd.wake(); if (galton) { galton.fast = 3; return; } if (busy || !game || game.over || drag) return;
  if (pend) return flush();
  const p = pick(e); if (!p) { if (magnet) endMagnet(); return; }
  if (magnet) { const S = game.S, s = ((Math.round(p.a / TAU * S) % S) + S) % S; magnetTap(p.r * S + s, s); return; }
  stopPreview(); drag = { id: e.pointerId, r: p.r, a: p.a, a0: p.a, off: 0, k: 0, lock: false, x: e.clientX, y: e.clientY, t: performance.now() }; glow(p.r, .42); setLens(e); try { cv.setPointerCapture(e.pointerId); } catch { }
});
cv.addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.id) { if (!drag && !preview && e.pointerType === 'mouse' && game && !busy && !game.over) { const p = pick(e); glow(p ? p.r : -1, .14); cv.style.cursor = p ? 'grab' : ''; } return; }
  setLens(e);
  if (!drag.lock) { // erst Ring wählen: nach innen oder außen schieben wechselt ihn, seitlich dreht
    const q = pick(e); if (!q) return; const m = Math.hypot(e.clientX - drag.x, e.clientY - drag.y); if (m < 9) return;
    let w = q.a - drag.a; if (w > Math.PI) w -= TAU; if (w < -Math.PI) w += TAU;
    const c = at((drag.r + 1) * STEP + .15), quer = Math.abs(w) * rad(drag.r), laengs = c ? Math.abs(Math.hypot(c.x, c.z) - rad(drag.r)) : 0;
    if (q.r !== drag.r && laengs > quer) { Object.assign(drag, { r: q.r, a: q.a, x: e.clientX, y: e.clientY, moved: true }); glow(q.r, .42); snd.tick(); try { navigator.vibrate?.(5); } catch { } return; }
    if (quer < laengs * 1.2) return;
    if (game.lv.rings[drag.r].auto) { drag = null; setLens(null); glow(-1); return stubborn(); }
    drag.lock = true; aim(e); const z = at((drag.r + 1) * STEP + .15); if (z) drag.a = Math.atan2(z.x, z.z); return;
  }
  aim(e); const p = at((drag.r + 1) * STEP + .15); if (!p) return; const a = Math.atan2(p.x, p.z); let d = a - drag.a; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; drag.a = a; drag.off += d;
  const st = TAU / game.S, rust = game.lv.rings[drag.r] === 1; const v = rust ? Math.max(-st, Math.min(st, drag.off)) : drag.off; turnView(drag.r, v); drag.v = v;
  const k = Math.round(v / st); if (k !== drag.k) { drag.k = k; snd.tick(); try { navigator.vibrate?.(8); } catch { } }
});
function drop(e) { if (!drag || e.pointerId !== drag.id) return; const d = drag; drag = null; setLens(null); kr = d.r; glow(-1); const v = d.v || 0, S = game.S;
  if (!d.lock) { // nicht gedreht: kurzes Tippen oder nur Ring gesucht
    if (e.type !== 'pointerup' || d.moved || performance.now() - d.t > 450) return; const s = ((Math.round(d.a0 / TAU * S) % S) + S) % S, near = Math.abs(d.a0 - Math.round(d.a0 / TAU * S) * TAU / S) * rad(d.r) < .75;
    if (near && game.id[d.r * S + s]) { if (d.r === 0) magnet = { m: null, lift: true }; else return rollDown(d.r * S + s); magnetTap(s, s).then(() => { if (magnet && !magnet.m) endMagnet(); }); }
    return;
  }
  commit(d.r, e.type === 'pointercancel' ? 0 : Math.round(v / (TAU / game.S)), v); }
cv.addEventListener('pointerup', drop); cv.addEventListener('pointercancel', drop);
addEventListener('keydown', e => {
  if (!$('veil').hidden) { if (e.key === 'Escape' && !sticky) shut(); return; } if (!game || e.ctrlKey || e.metaKey && e.key !== 'z') return;
  const k = e.key.toLowerCase(); snd.wake();
  if (k === 'z') return undo(); if (k === 't') return hint(); if (k === 'h') return arm(true); if (k === 'escape') return endMagnet();
  if (busy || game.over || !k.startsWith('arrow')) return; e.preventDefault(); if (magnet) endMagnet(); if (preview) { kr = preview.r; stopPreview(); }
  kr = Math.min(kr, game.R - 1); if (pend && k !== 'arrowleft' && k !== 'arrowright') return flush(); if (k === 'arrowup') { kr = Math.min(game.R - 1, kr + 1); return glow(kr); } if (k === 'arrowdown') { kr = Math.max(0, kr - 1); return glow(kr); }
  glow(kr); turnBy(k === 'arrowright' ? 1 : -1);
});

/* ---------- Los ---------- */
resize(); start(save.lvl); $('load').classList.add('off'); requestAnimationFrame(frame);
// Prüfhilfe: Uhr von Hand weiterstellen
window.marbleattaq = { get game() { return game; }, get busy() { return busy; }, get galton() { return galton; }, save, start, commit, hint, stop: stopPreview, undo, arm, magnetTap, rollDown, turnBy, advance: ms => { manual = true; for (; ms > 0; ms -= 16) advance(16); }, draw() { gl.render(scene, cam); if (lens) drawLens(); return cv.toDataURL('image/jpeg', .85); }, auto() { manual = false; } };
