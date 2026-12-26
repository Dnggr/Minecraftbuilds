import { Sculptor, ball, box, curve, cyl, frame, hash3, patches, sculptRing, tube, union, type Paint, type P3, type Put } from '../sculpt';

/** Pieces that several wonders share. */
export const near = (c: number[][], x: number, y: number, z: number) => { let b = 0, d = 1e9; for (let i = 0; i < c.length; i++) { const q = Math.hypot(c[i][0] - x, c[i][1] - y, c[i][2] - z) - c[i][3]; if (q < d) { d = q; b = i; } } return b; };
export interface Hide { a: string; b: string; belly: string; spike: string; eye: string; tooth: string; tongue?: string }

/** Scales on the back, a pale belly, bands along the length. */
export function hide(c: number[][], h: Hide): Paint {
  return (x, y, z) => { const i = near(c, x, y, z), p = c[i]; if (y < p[1] - p[3] * 0.45) return h.belly; return (i % 5 === 0) !== hash3(x, y, z) < 0.22 ? h.b : h.a; };
}
/** Plates along the outside of a body. `out` points away from it. */
export function plates(w: Sculptor, c: number[][], b: string, out: (p: number[], i: number) => P3, every = 3, from = 2, len = 1.6) {
  for (let i = from; i < c.length - 1; i += every) { const p = c[i], d = out(p, i), n = Math.hypot(...d) || 1, u = d.map((v) => v / n), L = p[3] * 0.5 + len; w.line([p[0] + u[0] * (p[3] - 0.4), p[1] + u[1] * (p[3] - 0.4), p[2] + u[2] * (p[3] - 0.4)], [p[0] + u[0] * (p[3] + L), p[1] + u[1] * (p[3] + L), p[2] + u[2] * (p[3] + L)], b); }
}
/** A dragon's head. o is the middle of the skull, k its scale. Opens its mouth by `gape`. */
export function dragonHead(w: Sculptor, o: P3, yaw: number, pitch: number, k: number, h: Hide, gape = 1, horns = true) {
  const L = frame(o, yaw, pitch), q = (f: number, u: number, r: number, rad: number) => L.r(f * k, u * k, r * k, rad * k);
  const top = union(tube([q(-1.6, 0, 0, 2.1), q(1.6, 0.2, 0, 2.3)]), tube([q(1.2, -0.1, 0, 2.05), q(6.6, -0.2, 0, 1.35)]), tube([q(6.2, 0.7, 0.9, 0.7), q(6.6, 0.8, 0.9, 0.7)]), tube([q(6.2, 0.7, -0.9, 0.7), q(6.6, 0.8, -0.9, 0.7)]), tube([q(-0.6, 1.8, 1.6, 0.7), q(2.8, 1.7, 1.5, 0.6)]), tube([q(-0.6, 1.8, -1.6, 0.7), q(2.8, 1.7, -1.5, 0.6)]));
  w.skin(top, (x, y, z) => { const [f, u] = L.inv(x, y, z); return u < -1.1 * k && f > 1 ? (h.tongue ?? h.belly) : hash3(x, y, z) < 0.25 ? h.b : h.a; });
  w.skin(tube([q(-0.8, -1.6, 0, 1.5), q(2.5, -1.9 - gape * 0.8, 0, 1.3), q(6, -2.2 - gape * 2, 0, 0.95)]), (x, y, z) => { const [f, u] = L.inv(x, y, z); return f > 1.4 * k && u > -(2 + gape * (0.3 + (f / k) * 0.3)) * k ? (h.tongue ?? h.belly) : h.belly; });
  for (const s of [1, -1]) {
    for (let f = 2.6; f < 7; f += 1.15 / Math.min(1.2, k)) { const a = L(f * k, -1.75 * k, 1.05 * s * k); w.put(...a, h.tooth); }
    for (let f = 3.4; f < 6.3; f += 1.5 / Math.min(1.2, k)) { const a = L(f * k, (-1.15 - gape * (0.5 + f * 0.2)) * k, 0.8 * s * k); w.put(...a, h.tooth); }
    for (const [f, u] of [[2.3, 0.95], [2.9, 0.85], [2.6, 1.2]]) w.set(...L(f * k, u * k, 2.05 * s * k), h.eye);
    w.set(...L(2.5 * k, 0.9 * k, 1.75 * s * k), h.eye);
    if (horns) {
      w.skin(tube([q(-1, 1.7, 1.3 * s, 0.85), q(-4, 3.4, 2.3 * s, 0.7), q(-7.4, 3.9, 2.6 * s, 0.35)]), h.spike);
      w.skin(tube([q(-1, -0.3, 2 * s, 0.6), q(-3.8, 0.1, 3.4 * s, 0.35)]), h.spike);
      w.skin(tube([q(0, -1.6, 1.8 * s, 0.55), q(-2.6, -2.6, 3 * s, 0.35)]), h.spike);
    }
  }
  return L;
}
/** One wing: shoulder, elbow, wrist, then the finger tips from front to back, then where the skin meets the body. */
export function wing(w: Sculptor, pts: P3[], skin: Paint, arm: string) {
  const [s, e, r, ...tips] = pts, root = tips.pop()!;
  const arc = (a: readonly number[], b: readonly number[]) => [0, 1, 2].map((k) => (a[k] + b[k]) / 2 + (r[k] - (a[k] + b[k]) / 2) * 0.16);
  w.skin(tube([[...s, 1.5], [...e, 1.1], [...r, 0.9]]), arm);
  for (const t of tips) w.skin(tube([[...r, 0.75], [...t, 0.4]]), arm);
  for (let i = 0; i < tips.length - 1; i++) { const m = arc(tips[i], tips[i + 1]); w.sheet(r, tips[i], m, skin); w.sheet(r, m, tips[i + 1], skin); }
  const last = tips[tips.length - 1], m = arc(last, root);
  w.sheet(r, last, m, skin); w.sheet(r, m, e, skin); w.sheet(e, m, root, skin); w.sheet(e, root, s, skin);
}
/** Flames: a cone of coloured glass around a glowing core. */
export function breath(w: Sculptor, from: P3, to: P3, r: number, cols: [string, string, string]) {
  w.skin(tube([[...from, 0.6], [...to, r * 0.35]] as number[][]), (x, y, z) => (hash3(x, y, z) < 0.55 ? cols[0] : cols[1]), { solid: true });
  w.skin(tube([[...from, 1], [...to, r]] as number[][]), (x, y, z) => (hash3(x, y, z) < 0.5 ? null : hash3(z, x, y) < 0.5 ? cols[1] : cols[2]));
}
/** Leafy crown: a rough ball of leaves. */
export function crown(w: Sculptor, x: number, y: number, z: number, r: number, leaf: Paint, flat = 0.7) {
  w.skin(ball(x, y, z, r, r * flat, r), (a, b, c) => (hash3(a, b, c) < 0.06 ? null : typeof leaf === 'function' ? leaf(a, b, c) : leaf));
}
export function tree(w: Sculptor, x: number, z: number, y: number, h: number, log: string, leaf: Paint, r = 3) { crown(w, x, y + h, z, r, leaf, 0.8); w.box(x, y, z, x, y + h, z, log); }
export function palm(w: Sculptor, x: number, z: number, y: number, h: number, dx = 1) {
  const top = curve([[x, y, z, 0], [x + dx * 0.6, y + h * 0.5, z, 0], [x + dx * 2, y + h, z, 0]], 8); w.rope(top, 'jungle_log');
  const [a, b, c] = [Math.round(x + dx * 2), y + h, z];
  for (const [i, k] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) { const L = i && k ? 3 : 4; w.rope([[a, b + 1, c], [a + i * (L - 1), b + 1, c + k * (L - 1)], [a + i * L, b - 1, c + k * L]], 'jungle_leaves'); }
  w.set(a, b + 1, c, 'jungle_leaves'); w.put(a + 1, b, c, 'brown_wool'); w.put(a, b, c + 1, 'brown_wool');
}
/** A path of flat blocks in the ground from a to b. */
export function path(w: Sculptor, pts: [number, number][], half: number, b: Paint) {
  for (let i = 0; i < pts.length - 1; i++) { const [a, c] = [pts[i], pts[i + 1]], n = Math.ceil(Math.hypot(c[0] - a[0], c[1] - a[1])) * 2; for (let q = 0; q <= n; q++) { const x = a[0] + ((c[0] - a[0]) * q) / n, z = a[1] + ((c[1] - a[1]) * q) / n; w.box(Math.round(x - half), -1, Math.round(z - half), Math.round(x + half), -1, Math.round(z + half), b); } }
}
/** Two doors in a wall facing +z, with a clear way in. */
export function gate(w: Sculptor, x: number, y: number, z: number, wide: number, high: number, deep = 3) { w.hole(x - wide, y, z - deep, x + wide, y + high - 1, z + deep); }
export const lampPost = (w: Sculptor, x: number, z: number, y: number, h: number, post: string, lamp: Put) => { w.box(x, y, z, x, y + h - 1, z, post); w.set(x, y + h, z, lamp); };
export { ball, box, cyl, patches, sculptRing };
