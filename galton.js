// Physik des Galtonbretts in 2D: Nägel, Wände, Fächer und Murmel gegen Murmel.
// Ursprung = Oberkante der Fächer, Mitte. Ohne Grafik, damit es sich prüfen lässt.
export const B = { n: 7, dx: 1.3, rows: 8, dy: 1.02, pin: .12, r: .28, deep: 4.4, wall: .05, y0: -30, val: [30, 12, 5, 2, 5, 12, 30], pins: [] };
for (let r = 0; r < B.rows; r++) { const o = r % 2; for (let i = 0; i <= B.n - o; i++) { const x = (i - (B.n - o) / 2) * B.dx; if (Math.abs(x) < 3.5) B.pins.push([x, (B.rows - r) * B.dy - .35, r]); } }
const W = B.n * B.dx / 2, H = B.rows * B.dy, D = 2 * B.r;

export const entry = i => ({ x: (i % 3 - 1) * .3, y: H + 2.1 + i * .62 });
export const make = (n, rnd = Math.random) => Array.from({ length: n }, (_, i) => ({ ...entry(i), x: entry(i).x + (rnd() - .5) * .1, vx: 0, vy: 0, bin: -1, hit: false, still: 0, t: 0 }));

// on.pin(reihe), on.bin(fach) melden Treffer
export function step(b, h, on = {}, rnd = Math.random) {
  for (const p of b) {
    if (p.still > .3) continue; // liegt fest
    const drag = p.bin < 0 ? 4 : 1.5;
    p.vx *= 1 - drag * h; p.vy = Math.max(p.vy - 17 * h, -9); p.px = p.x; p.py = p.y; p.x += p.vx * h; p.y += p.vy * h;
    if (p.bin < 0) {
      p.t = Math.hypot(p.vx, p.vy) < .5 ? p.t + h : 0; if (p.t > .5) { p.vx += (rnd() - .5) * 4; p.vy += 1.5; p.t = 0; } // klemmt: anstupsen
      for (const q of B.pins) {
        const dx = p.x - q[0], dy = p.y - q[1], m = B.r + B.pin, d2 = dx * dx + dy * dy; if (d2 >= m * m) continue;
        const d = Math.sqrt(d2) || .01, nx = dx / d, ny = dy / d, v = p.vx * nx + p.vy * ny; p.x = q[0] + nx * m; p.y = q[1] + ny * m;
        if (v < 0) { p.vx -= 1.1 * v * nx; p.vy -= 1.1 * v * ny; p.vx += (rnd() - .5) * .8; if (v < -1) on.pin?.(q[2]); }
      }
    }
  }
  for (let it = 0; it < 4; it++) {
    for (let i = 0; i < b.length; i++) for (let j = i + 1; j < b.length; j++) {
      const p = b[i], q = b[j], dx = q.x - p.x, dy = q.y - p.y; if (Math.abs(dx) >= D || Math.abs(dy) >= D) continue;
      const d2 = dx * dx + dy * dy; if (d2 >= D * D) continue;
      const fp = p.still > .3, fq = q.still > .3; if (fp && fq) continue;
      const d = Math.sqrt(d2) || .01, nx = dx / d, ny = dy / d, o = D - d, a = fp ? 0 : fq ? 1 : .5;
      p.x -= nx * o * a; p.y -= ny * o * a; q.x += nx * o * (1 - a); q.y += ny * o * (1 - a);
      const v = (q.vx - p.vx) * nx + (q.vy - p.vy) * ny;
      if (v < 0) { const k = 1.15 * v; p.vx += k * nx * a; p.vy += k * ny * a; q.vx -= k * nx * (1 - a); q.vy -= k * ny * (1 - a); }
      if (p.bin >= 0 && q.bin === p.bin) for (const z of [p, q]) if (!z.hit) { z.hit = true; on.bin?.(z.bin); }
    }
    for (const p of b) {
      if (p.still > .3) continue;
      if (p.y > H + .55) { const l = Math.max(.31, .31 + (p.y - H - .85) * 1.4); if (Math.abs(p.x) > l) { p.x = Math.sign(p.x) * l; p.vx *= -.2; } }
      if (p.bin < 0 && p.y < -.05) p.bin = Math.max(0, Math.min(B.n - 1, Math.floor((p.x + W) / B.dx)));
      const l = p.bin < 0 ? -W : -W + p.bin * B.dx + (p.bin ? B.wall : 0), r = p.bin < 0 ? W : -W + (p.bin + 1) * B.dx - (p.bin < B.n - 1 ? B.wall : 0);
      if (p.x < l + B.r) { p.x = l + B.r; if (p.vx < 0) p.vx *= -.3; } if (p.x > r - B.r) { p.x = r - B.r; if (p.vx > 0) p.vx *= -.3; }
      if (p.y < -B.deep + B.r) { p.y = -B.deep + B.r; if (p.vy < 0) p.vy *= -.15; if (!p.hit) { p.hit = true; on.bin?.(p.bin); } }
    }
  }
  for (const p of b) if (p.bin >= 0 && p.still <= .3 && (p.age = (p.age || 0) + h) > 2.5) { // wackelt nur noch: festlegen
    if (!p.hit) { p.hit = true; on.bin?.(p.bin); } p.still = 1; p.vx = p.vy = 0;
  }
  for (const p of b) if (p.still <= .3) p.still = p.hit && Math.hypot(p.x - p.px, p.y - p.py) < .5 * h ? p.still + h : 0;
}
export const done = b => b.every(p => p.hit && p.still > .3);
