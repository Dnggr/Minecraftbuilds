import { ball, box, cyl, curve, hash3, noise, patches, rough, tube, union, type Field, type Paint, type Put, type Sculptor } from '../sculpt';
import { rim } from './fusions';
import { roofs, slab, walls, type Cap, type Spot, type Wing } from './housekit';
import { tree } from './parts';
import { away, mod } from './prodigies';
import { field, outside } from './titans';

// Parts for houses that stand on rock: crags, ivy, wheels, boats and coloured trees.
export const F = 11;
type Mix = (x: number, y: number, z: number) => string;
/** Mixes used by several houses. Made on first use, because this file and the sculptor load each other. */
export const lazy = (make: () => Mix): Mix => { let f: Mix | undefined; return (x, y, z) => (f ??= make())(x, y, z); };
export const rock = lazy(() => patches(5, ['stone', 4], ['andesite', 3], ['cobblestone', 2], ['mossy_cobblestone', 1]));
export const old = lazy(() => patches(4, ['cobblestone', 3], ['stone_bricks', 3], ['mossy_cobblestone', 1], ['andesite', 1]));
/** The room a set of wings takes up, one block wider on every side. */
export const bulk = (W: Wing[]): Field => union(...W.map((a) => box(a.x0 - 1, (a.y0 ?? 0) - 1, a.z0 - 1, a.x1 + 1, a.y1 + 1, a.z1 + 1)));
/** Rock around the foot of a house, green where it is flat. `door` keeps a clear way in, from z on. */
export function crag(w: Sculptor, f: Field, W: Wing[], o: { door?: [number, number, number]; stone?: Mix; green?: Mix; amount?: number } = {}) {
  const r = rough(f, o.amount ?? 2.4, 6), [dx, dz, half] = o.door ?? [0, 999, 0], g = field(r.lo, r.hi, (x, y, z) => Math.max(r.at(x, y, z), z > dz && Math.abs(x - dx) < half + y * 0.35 && y < 14 ? 1 : -99)), stone = o.stone ?? rock, green = o.green ?? ((x, _y, z) => (hash3(x, 1, z) < 0.3 ? 'grass_block' : 'moss_block'));
  w.skin(outside(g, bulk(W)), (x, y, z) => (g.at(x, y + 1, z) > 0 && noise(x / 7, 3, z / 7) > 0.3 ? green(x, y, z) : stone(x, y, z)), { from: 0, over: false }); w.mend();
}
/** Height of the first free block above whatever stands at x, z. */
export const topAt = (w: Sculptor, x: number, z: number, from = 100) => { let y = from; while (y > 0 && !w.g.has(x, y - 1, z)) y--; return y; };
/** Leaves that climb up the walls in patches. */
export const ivy = (w: Sculptor, W: Wing[], leaf: Paint, much = 0.4, high = 40) => { walls(w, W, (s) => (s.y < high && noise(s.x / 6 + s.side, s.y / 9, s.z / 6) > 1 - much && !(s.side === 0 && Math.abs(s.x) < 6 && s.y < 11) ? (typeof leaf === 'string' ? leaf : leaf(s.x, s.y, s.z)) : null), { out: 1 }); w.mend(); };
/** Windows counted from the ground, so that they line up with the floors. 'g' glass, 'f' frame, 's' sill. */
export function win(s: Spot, p: number, half: number, lo: number, hi: number, arch = 0): '' | 'g' | 'f' | 's' {
  const n = Math.round(s.c / p), k = Math.abs(s.c - n * p), f = mod(s.y, F), top = hi - Math.round(arch * k);
  if (Math.abs(n * p) + half + 2 > s.half || k > half + 1) return '';
  return k <= half && f >= lo && f <= top ? 'g' : f === lo - 1 ? 's' : f >= lo && f <= top + 1 ? 'f' : '';
}
export interface Timber { beam: string; wall: Mix; glass: [string, string]; frame: string; p?: number; half?: number; base?: Mix; upto?: number; arch?: number; brace?: boolean }
/** Beams, plaster and warm windows, on a stone foot if there is one. */
export const timber = (o: Timber) => (s: Spot): Put => {
  const p = o.p ?? 7, e = s.half - Math.abs(s.c), f = mod(s.y, F), low = s.y < (o.upto ?? 0), q = s.y > s.wing.y1 ? '' : win(s, p, o.half ?? 1, 3, 7, o.arch ?? 0);
  if (q === 'g') return o.glass[hash3(Math.round(s.c / p), Math.floor(s.y / F), s.side) < 0.7 ? 0 : 1];
  if (q) return o.frame;
  if (low && o.base) return o.base(s.x, s.y, s.z);
  const k = mod(Math.abs(s.c) + p / 2, p);
  return e < 1 || f === 10 || f === 0 || k < 1 || (o.brace && Math.abs(k - p / 2) >= f - 1 && f < 3) ? o.beam : o.wall(s.x, s.y, s.z);
};
/** Walls, floors and ceilings of all wings in one step. */
export function raise(w: Sculptor, W: Wing[], skin: (s: Spot) => Put, floor: string, caps?: Cap[]) {
  for (const a of W) if (a.y0) slab(w, a, a.y0, floor);
  walls(w, W, skin, { from: 1, caps }); for (const a of W) slab(w, a, a.y1, floor);
}
/** Tiles with a clear edge all around. */
export const tiles = (w: Sculptor, caps: Cap[], edge: string, tile: Mix, skip: Wing[] = [], t = 2) => { roofs(w, caps, (x, y, z) => (rim(caps, x, z) ? edge : tile(x, y, z)), skip, t); w.mend(); };
/** A wooden wheel that turns on an axle along x, with buckets between two rings. */
export function wheel(w: Sculptor, x: number, y: number, z: number, r: number, deep: number, ring: string, spoke: string, paddle: string) {
  for (let a = -r - 1; a <= r + 1; a++) for (let c = -r - 1; c <= r + 1; c++) {
    const d = Math.hypot(a, c), t = (Math.atan2(a, c) / 6.283) * 12; if (y + c < 0) continue;
    if (d <= r + 0.4 && d > r - 1.4) for (const k of [0, deep]) w.set(x + k, y + c, z + a, ring, false);
    else if (d < 1.6 || (d <= r && away(t) * d * 0.52 < 0.6)) for (const k of [0, deep]) w.set(x + k, y + c, z + a, spoke, false);
    if (d <= r + 1.2 && d > r - 2 && away(t) * d * 0.52 < 0.6) w.box(x, y + c, z + a, x + deep, y + c, z + a, paddle, false);
  }
  w.box(x - 1, y, z, x + deep + 1, y, z, spoke, false);
}
/** Four sails in front of a wall. */
export function sails(w: Sculptor, x: number, y: number, z: number, r: number, arm: string, cloth: string, turn = 0.5) {
  for (let i = 0; i < 4; i++) { const a = turn + i * 1.5708, u = Math.sin(a), v = Math.cos(a), at = (k: number, q: number) => [x + u * k + v * q, y + v * k - u * q, z]; w.sheet(at(3, 0.5), at(r, 0.5), at(r, 3.4), cloth); w.sheet(at(3, 0.5), at(3, 3.4), at(r, 3.4), cloth); w.line([x, y, z], at(r, 0), arm, true); }
  w.box(x - 1, y - 1, z, x + 1, y + 1, z + 1, 'gold_block');
}
/** A stack of smoke that drifts to one side. */
export const smoke = (w: Sculptor, x: number, y: number, z: number, n = 3, b = 'white_wool', drift = 0.5) => { for (let i = 0, h = 1; i < n; i++) { const r = 2 + i * 0.9; w.skin(ball(x + h * drift, y + h, z, r), b, { over: false }); h += r * 1.7; } };
/** A copper stack that leans out, bends and goes up again. */
export function stack(w: Sculptor, pts: number[][], b: string, ring: string, r = 1.6) { const c = curve(pts.map((p) => [...p, r]), 7); w.skin(tube(c, 1), (x, y, z) => (mod(Math.round(y + (x + z) * 0.5), 7) === 0 ? ring : b), { over: false, from: 0 }); const [x, y, z] = pts[pts.length - 1]; w.skin(cyl(x, z, y, y + 2, r + 1.2), ring, { over: false }); }
/** Leafy trees in two or three colours, on whatever ground there is. */
export function trees(w: Sculptor, at: [number, number, number][], log: string, cols: string[], r = 4.6) {
  for (const [x, z, h] of at) { const y = topAt(w, x, z, 60), leaf = (a: number, b: number, c: number) => cols[Math.min(cols.length - 1, Math.floor(hash3(a, b, c) ** 1.7 * cols.length))]; tree(w, x, z, y, h, log, leaf, r); w.skin(union(ball(x + r * 0.7, y + h - 1, z + 1, r * 0.66), ball(x - r * 0.6, y + h - 2, z - 1, r * 0.7)), leaf, { over: false, thin: true }); }
}
/** Wide steps that follow a line up a slope. */
export function climb(w: Sculptor, pts: number[][], b: string, rail: string, half = 1) { const c = curve(pts.map((p) => [...p, 1]), 16); for (const [i, p] of c.entries()) { const q = c[Math.min(c.length - 1, i + 1)], o = c[Math.max(0, i - 1)], dx = q[0] - o[0], dz = q[2] - o[2], l = Math.hypot(dx, dz) || 1, y = Math.round(p[1]); for (let k = -half - 1; k <= half + 1; k++) { const x = p[0] - (dz / l) * k, z = p[2] + (dx / l) * k; if (Math.abs(k) > half) { if (i % 3 === 0) w.box(x, y, z, x, y + 1, z, rail, false); } else { w.set(x, y, z, b); w.box(x, y + 1, z, x, y + 3, z, () => null); w.box(x, Math.max(0, y - 2), z, x, y - 1, z, b, false); } } } }
/** A round sea or lake around the plot. Leaves the ground under the wings alone. */
export const lake = (w: Sculptor, f: (x: number, z: number) => number, W: Wing[] = [], light = 0.016) => w.flat(-1, (x, z) => f(x, z) + (noise(x / 9, 3, z / 9) - 0.5) * 0.2 < 1 && !W.some((a) => !a.y0 && x >= a.x0 && x <= a.x1 && z >= a.z0 && z <= a.z1), (x, _y, z) => (hash3(x, 1, z) < light ? 'sea_lantern' : 'water'), 78);
