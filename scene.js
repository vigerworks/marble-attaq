// 3D-Bausteine: Holz, Glas, Ringe, Murmeln, Galtonbrett.
import * as T from './three.module.min.js';
export { T };

export const STEP = .5, WIDE = 1, RIN = 1.15, BALL = .41;
export const COLORS = [0, '#d8203a', '#ffae00', '#1759d6', '#17a058', '#9238cf', '#f4f1ea', '#0fb5c4'];
export const NAMES = ['', 'Rot', 'Gelb', 'Blau', 'Grün', 'Violett', 'Weiß', 'Türkis'];
export const WORLDS = ['#f0a98c', '#8ec7d2', '#b9cf7a', '#f4c75b', '#ea7b68', '#8a5a86', '#2f7f86', '#4c5da3', '#2b2f5e', '#14424a'];

const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; };
const tex = c => { const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };
let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;

function woodTex(base, dark, light) {
  const t = tex(canvas(512, 512, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 150; i++) {
      const y = rnd() * h, a = 3 + rnd() * 9, f = .006 + rnd() * .008, p = rnd() * 6;
      g.strokeStyle = rnd() < .6 ? dark : light; g.globalAlpha = .08 + rnd() * .22; g.lineWidth = .6 + rnd() * 3.2;
      g.beginPath(); for (let x = 0; x <= w; x += 16) g.lineTo(x, y + Math.sin(x * f + p) * a); g.stroke();
    }
  }));
  t.wrapS = t.wrapT = T.RepeatWrapping; return t;
}

function envMap(renderer) {
  const s = new T.Scene(); s.background = new T.Color('#8d8177');
  const box = (x, y, z, w, h, i, c = '#ffffff') => {
    const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(i), side: T.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
  };
  box(-5, 8, 3, 5, 5, 9); box(7, 5, -4, 3, 7, 4, '#ffe2b8'); box(0, 4, 10, 9, 2, 2.5, '#dff1ff'); box(0, -8, 0, 20, 20, .5, '#a5673f');
  const p = new T.PMREMGenerator(renderer), e = p.fromScene(s, .03).texture; p.dispose(); return e;
}

export function makeKit(renderer) {
  const env = envMap(renderer);
  const birch = woodTex('#edd3ab', '#b98a55', '#fff0d2'), cherry = woodTex('#b8683d', '#6e3216', '#dd9565'), walnut = woodTex('#5b3422', '#2c150b', '#855138');
  const std = (o) => new T.MeshStandardMaterial({ roughness: .55, ...o });
  const mat = {
    birch: std({ map: birch }), cherry: std({ map: cherry }), walnut: std({ map: walnut, roughness: .5 }),
    rust: std({ color: '#8b4a2b', roughness: .85, metalness: .35, map: birch }),
    brass: std({ color: '#d9a441', roughness: .3, metalness: .6 }),
    boss: new T.MeshPhysicalMaterial({ color: '#17131f', roughness: .3, clearcoat: 1, clearcoatRoughness: .15 }), gold: new T.MeshBasicMaterial({ color: '#ffc23d' }),
    dark: std({ color: '#3a1f12', roughness: .8 }), steel: std({ color: '#cfd3d6', roughness: .25, metalness: .9 }),
    ice: new T.MeshPhysicalMaterial({ color: '#cdefff', roughness: .12, transparent: true, opacity: .55, flatShading: true, clearcoat: 1 })
  };
  const swirl = (a, b, c) => tex(canvas(256, 128, (g, w, h) => {
    g.fillStyle = a; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 7; i++) {
      g.strokeStyle = i % 2 ? b : c; g.globalAlpha = .55; g.lineWidth = 4 + (i % 3) * 5; g.beginPath();
      for (let x = 0; x <= w; x += 8) g.lineTo(x, (i + .5) * h / 7 + Math.sin(x / w * Math.PI * 2 + i) * 13); g.stroke();
    }
  }));
  const glass = map => new T.MeshPhysicalMaterial({ map, roughness: .16, clearcoat: 1, clearcoatRoughness: .04, envMapIntensity: 1.1 });
  const ballMat = COLORS.map((c, i) => {
    if (!i) return null; const k = new T.Color(c), l = k.clone().lerp(new T.Color('#fff'), .28), d = k.clone().lerp(new T.Color(i === 6 ? '#9db4c8' : '#000'), .3);
    return glass(swirl(c, '#' + l.getHexString(), '#' + d.getHexString()));
  });
  ballMat[9] = glass(tex(canvas(256, 128, (g, w, h) => { const l = g.createLinearGradient(0, 0, w, h); ['#d8203a', '#ffb400', '#17a058', '#0fb5c4', '#1759d6', '#9238cf', '#d8203a'].forEach((c, i) => l.addColorStop(i / 6, c)); g.fillStyle = l; g.fillRect(0, 0, w, h); })));
  const grey = new T.MeshPhysicalMaterial({ color: '#8b8580', roughness: .5, clearcoat: .4 });
  const sym = ['', 'kreis', 'dreieck', 'quadrat', 'stern', 'raute', 'kreuz', 'ring', '', 'plus', 'frage'].map((n, i) => n && new T.SpriteMaterial({
    depthTest: true, map: tex(canvas(96, 96, g => {
      g.translate(48, 48); g.fillStyle = i === 6 ? '#26313d' : '#fff'; g.strokeStyle = g.fillStyle; g.lineWidth = 11; g.lineCap = 'round'; g.beginPath();
      const poly = (k, r1, r2 = r1, o = 0) => { for (let j = 0; j < k; j++) { const a = j / k * 6.2832 - 1.5708 + o, r = j % 2 ? r2 : r1; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill(); };
      if (n === 'kreis') { g.arc(0, 0, 19, 0, 7); g.fill(); } if (n === 'dreieck') poly(3, 27); if (n === 'quadrat') poly(4, 27, 27, .785); if (n === 'stern') poly(10, 29, 13); if (n === 'raute') poly(4, 28, 19);
      if (n === 'kreuz') { g.moveTo(-16, -16); g.lineTo(16, 16); g.moveTo(16, -16); g.lineTo(-16, 16); g.stroke(); } if (n === 'ring') { g.arc(0, 0, 17, 0, 7); g.stroke(); }
      if (n === 'plus') { g.moveTo(-20, 0); g.lineTo(20, 0); g.moveTo(0, -20); g.lineTo(0, 20); g.stroke(); }
      if (n === 'frage') { g.font = '800 68px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', 0, 4); }
    }))
  }));
  const sph = new T.SphereGeometry(BALL, 32, 20), iceG = new T.IcosahedronGeometry(BALL * 1.27, 1);
  const up = new T.Vector3(0, .85, .55).normalize().multiplyScalar(BALL * 1.06);

  // Murmel = Gruppe (steht) + Kugel (rollt) + Symbol + Eis
  function marble(v, symbols) {
    const g = new T.Group(), f = v & 15, m = new T.Mesh(sph, ballMat[f]);
    m.castShadow = true; m.rotation.set(rnd() * 6, rnd() * 6, rnd() * 6);
    const s = new T.Sprite(sym[f]); s.position.copy(up); s.scale.setScalar(.5);
    g.add(m, s); g.userData = { f, m, s, hidden: false, ice: null };
    if (v & 16) { const i = new T.Mesh(iceG, mat.ice); i.rotation.set(1, 2, 3); g.add(i); g.userData.ice = i; }
    look(g, symbols); return g;
  }
  function look(g, symbols) {
    const u = g.userData; u.m.material = u.hidden ? grey : ballMat[u.f];
    u.s.material = sym[u.hidden ? 10 : u.f]; u.s.visible = u.hidden || symbols;
  }
  function flat(geo, scale, ox) { // Holzmaserung von oben auflegen
    const p = geo.attributes.position, uv = geo.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / scale + ox, (p.getZ(i) + p.getY(i) * .7) / scale + ox * 1.7);
    return geo;
  }
  const lathe = (pts, seg = 96) => new T.LatheGeometry(pts.slice().reverse().map(p => new T.Vector2(p[0], p[1])), seg);

  function ring(r, R, S, type) {
    const g = new T.Group(), c = RIN + (R - 1 - r) * WIDE, a = c - WIDE / 2 + .02, b = c + WIDE / 2 - .02, h = STEP;
    const inner = r === R - 1 ? .02 : a - .12, gear = type && type.g !== undefined, auto = type && type.auto;
    const body = new T.Mesh(flat(lathe([[inner, -h], [inner, 0], [c - .4, 0], [c - .33, -.045], [c, -.1], [c + .33, -.045], [c + .4, 0], [b - .05, 0], [b, -.05], [b, -h]]), 5, r * .37), auto ? mat.boss : type === 1 ? mat.rust : gear ? mat.brass : r % 2 ? mat.cherry : mat.birch);
    body.castShadow = body.receiveShadow = true; g.add(body);
    const cup = new T.CircleGeometry(.24, 24), sep = new T.BoxGeometry(.045, .03, WIDE * .8);
    for (let s = 0; s < S; s++) {
      const w = s / S * Math.PI * 2, m = new T.Mesh(cup, mat.dark); m.rotation.x = -Math.PI / 2; m.position.set(Math.sin(w) * c, -.048, Math.cos(w) * c); m.receiveShadow = true; g.add(m);
      if (auto) continue; const v = w + Math.PI / S, l = new T.Mesh(sep, gear || type === 1 ? mat.dark : r % 2 ? mat.birch : mat.cherry); l.position.set(Math.sin(v) * c, -.005, Math.cos(v) * c); l.rotation.y = v; g.add(l);
      if (type === 1) for (const o of [-.22, .22]) { const n = new T.Mesh(new T.SphereGeometry(.09, 10, 8), mat.steel); n.position.set(Math.sin(v + o / c) * c, 0, Math.cos(v + o / c) * c); n.scale.y = .6; g.add(n); }
    }
    if (auto) for (let s = 0; s < S; s++) for (let j = 0; j < Math.abs(type.auto); j++) { // Pfeile in Laufrichtung
      const v = (s + .5) / S * Math.PI * 2 + (Math.abs(type.auto) > 1 ? (j - .5) * .34 / c : 0), t = new T.Mesh(new T.CircleGeometry(Math.min(.24, c * .16), 3), mat.gold);
      t.rotation.order = 'YXZ'; t.rotation.set(-Math.PI / 2, v, type.auto > 0 ? 0 : Math.PI); t.position.set(Math.sin(v) * c, .008, Math.cos(v) * c); g.add(t);
    }
    if (gear) {
      const n = Math.round(b * 12), t = new T.InstancedMesh(new T.BoxGeometry(.13, h * .8, .15), mat.brass, n), o = new T.Object3D();
      for (let i = 0; i < n; i++) { const w = i / n * Math.PI * 2; o.position.set(Math.sin(w) * (b + .02), -h * .55, Math.cos(w) * (b + .02)); o.rotation.y = w; o.updateMatrix(); t.setMatrixAt(i, o.matrix); }
      t.castShadow = true; g.add(t);
    }
    const glow = new T.Mesh(new T.RingGeometry(a, b, 72), new T.MeshBasicMaterial({ color: '#12cfff', transparent: true, opacity: 0, depthWrite: false }));
    glow.rotation.x = -Math.PI / 2; glow.position.y = .012; g.add(glow);
    g.position.y = (r + 1) * h; g.userData = { c, glow, type }; return g;
  }
  function base(R) {
    const g = new T.Group(), o = RIN + (R - .5) * WIDE;
    const m = new T.Mesh(flat(lathe([[0, 0], [o + .02, 0], [o + .06, -.12], [o + .32, -.2], [o + .58, -.12], [o + .62, .1], [o + .8, .1], [o + .84, .04], [o + .84, -.55], [o + .7, -.65], [0, -.65]]), 7, .2), mat.walnut);
    m.castShadow = m.receiveShadow = true; g.add(m);
    for (const [q, y] of [[o + .71, .1]]) { const t = new T.Mesh(new T.TorusGeometry(q, .035, 8, 96), mat.brass); t.rotation.x = Math.PI / 2; t.position.y = y; g.add(t); }
    g.userData.gutter = o + .32; g.userData.out = o + .84; return g;
  }
  function knob(R) {
    const g = new T.Group(), b = new T.Mesh(new T.SphereGeometry(.2, 24, 16), mat.brass), f = new T.Mesh(new T.CylinderGeometry(.24, .33, .16, 32), mat.walnut);
    f.position.y = R * STEP + .08; b.position.y = R * STEP + .3; b.castShadow = f.castShadow = true; g.add(b, f); return g;
  }
  // Galtonbrett, Ursprung = Oberkante der Fächer, Mitte
  function board(B) {
    const g = new T.Group(), W = B.n * B.dx, H = B.rows * B.dy;
    const back = new T.Mesh(new T.BoxGeometry(W + .7, H + B.deep + 2.6, .3), mat.birch); back.position.set(0, (H - B.deep) / 2 + 1, -.62); back.receiveShadow = true; g.add(back);
    const bar = (x, y, w, h, m = mat.walnut, d = 1.1) => { const q = new T.Mesh(new T.BoxGeometry(w, h, d), m); q.position.set(x, y, -.1); q.castShadow = q.receiveShadow = true; g.add(q); return q; };
    for (const s of [-1, 1]) { bar(s * (W / 2 + .2), (H - B.deep) / 2 + 1, .4, H + B.deep + 2.8); const f = bar(s * (W / 4 + .45), H + 1.45, W / 2 - .7, .26); f.rotation.z = s * .32; }
    bar(0, -B.deep - .35, W + .8, .7);
    for (let i = 1; i < B.n; i++) bar(-W / 2 + i * B.dx, -B.deep / 2 - .1, .1, B.deep - .2, mat.cherry, .8);
    const pin = new T.InstancedMesh(new T.CylinderGeometry(B.pin, B.pin, .95, 14), mat.brass, B.pins.length), o = new T.Object3D(); o.rotation.x = Math.PI / 2;
    B.pins.forEach((p, i) => { o.position.set(p[0], p[1], 0); o.updateMatrix(); pin.setMatrixAt(i, o.matrix); }); pin.castShadow = true; g.add(pin);
    B.val.forEach((v, i) => {
      const t = new T.Mesh(new T.PlaneGeometry(1.05, .7), new T.MeshBasicMaterial({ transparent: true, map: tex(canvas(192, 128, c => { c.fillStyle = '#ffedd3'; c.font = '400 92px "Lilita One",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(v, 96, 68); })) }));
      t.position.set(-W / 2 + (i + .5) * B.dx, -B.deep - .36, .47); t.scale.setScalar(.95); g.add(t);
    });
    return g;
  }
  return { env, mat, marble, look, ring, base, knob, board };
}
