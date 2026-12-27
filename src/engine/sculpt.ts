import { part } from './part';
import { block } from './blocks';
import { DX, DZ, Grid, hash3, key, type Rng, least, most } from './grid';
import { furnish, light, type Room } from './interior';
import { placeable } from './generate';
import type { RoomKind } from './plans';
import { PHASES, Shell, k2, nice, ux, uz, type Phase, type StepInfo, type V } from './shell';
import { styleById } from './styles';

/** Free-form shapes. A field is negative inside a body, zero on its skin and roughly a distance outside it. */
export type P3 = [number, number, number];
export interface Field { at(x: number, y: number, z: number): number; lo: P3; hi: P3 }
const F = (lo: P3, hi: P3, at: Field['at']): Field => ({ lo, hi, at });
export const ball = (x: number, y: number, z: number, rx: number, ry = rx, rz = rx): Field =>
  F([x - rx, y - ry, z - rz], [x + rx, y + ry, z + rz], (a, b, c) => (Math.hypot((a - x) / rx, (b - y) / ry, (c - z) / rz) - 1) * Math.min(rx, ry, rz));
export const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): Field =>
  F([x0, y0, z0], [x1, y1, z1], (a, b, c) => Math.max(x0 - a, a - x1, y0 - b, b - y1, z0 - c, c - z1));
/** A box with its edges cut off, for armour and machines. */
export const plate = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, c = 1.5): Field => {
  const m = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], h = [(x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2];
  return F([x0, y0, z0], [x1, y1, z1], (x, y, z) => { const a = Math.abs(x - m[0]) - h[0], b = Math.abs(y - m[1]) - h[1], e = Math.abs(z - m[2]) - h[2]; return Math.max(a, b, e, (a + b + c) * 0.7, (b + e + c) * 0.7, (a + e + c) * 0.7); });
};
/** Upright round body whose radius runs from r0 at the bottom to r1 at the top. */
export const cyl = (x: number, z: number, y0: number, y1: number, r0: number, r1 = r0, curve = 1): Field => {
  const m = Math.max(r0, r1);
  return F([x - m, y0, z - m], [x + m, y1, z + m], (a, b, c) => Math.max(y0 - b, b - y1, Math.hypot(a - x, c - z) - (r0 + (r1 - r0) * Math.pow(Math.min(1, Math.max(0, (b - y0) / Math.max(1, y1 - y0))), curve))));
};
const bone = (a: readonly number[], b: readonly number[], x: number, y: number, z: number) => {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], q = dx * dx + dy * dy + dz * dz || 1;
  const t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / q));
  return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t, z - a[2] - dz * t) - (a[3] + (b[3] - a[3]) * t);
};
/** A smooth curve through the points. */
export function curve(pts: number[][], per = 6): number[][] {
  const out: number[][] = [], n = pts.length;
  for (let i = 0; i < n - 1; i++) for (let s = 0; s < per; s++) {
    const [p0, p1, p2, p3] = [pts[Math.max(0, i - 1)], pts[i], pts[i + 1], pts[Math.min(n - 1, i + 2)]], t = s / per;
    out.push(p1.map((_, k) => 0.5 * (2 * p1[k] + (p2[k] - p0[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t * t * t)));
  }
  out.push(pts[n - 1]);
  return out;
}
/** A limb, neck or tail: a smooth tube through [x, y, z, radius] points. */
export function tube(pts: number[][], per = 6): Field {
  const c = pts.length > 2 ? curve(pts, per) : pts, lo: P3 = [1e9, 1e9, 1e9], hi: P3 = [-1e9, -1e9, -1e9];
  for (const p of c) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p[k] - p[3]); hi[k] = Math.max(hi[k], p[k] + p[3]); }
  return F(lo, hi, (x, y, z) => { let m = 1e9; for (let i = 0; i < c.length - 1; i++) { const a = c[i], b = c[i + 1], r = Math.max(a[3], b[3]) + 4; if (m < 1e8 && (x < Math.min(a[0], b[0]) - r - 4 || x > Math.max(a[0], b[0]) + r + 4 || y < Math.min(a[1], b[1]) - r - 4 || y > Math.max(a[1], b[1]) + r + 4)) continue; m = Math.min(m, bone(a, b, x, y, z)); } return m; });
}
const joinBox = (f: Field[]): [P3, P3] => [[0, 1, 2].map((k) => least(f.map((q) => q.lo[k]))) as P3, [0, 1, 2].map((k) => most(f.map((q) => q.hi[k]))) as P3];
export const union = (...f: Field[]): Field => F(...joinBox(f), (x, y, z) => { let m = 1e9; for (const q of f) m = Math.min(m, q.at(x, y, z)); return m; });
/** Union with rounded joins, for flesh and rock. */
export const blend = (k: number, ...f: Field[]): Field => F(...joinBox(f), (x, y, z) => { let m = f[0].at(x, y, z); for (let i = 1; i < f.length; i++) { const b = f[i].at(x, y, z), h = Math.max(0, k - Math.abs(m - b)) / k; m = Math.min(m, b) - (h * h * k) / 4; } return m; });
export const minus = (a: Field, ...b: Field[]): Field => F(a.lo, a.hi, (x, y, z) => { let m = a.at(x, y, z); for (const q of b) m = Math.max(m, -q.at(x, y, z)); return m; });
export const both = (a: Field, b: (x: number, y: number, z: number) => number): Field => F(a.lo, a.hi, (x, y, z) => Math.max(a.at(x, y, z), b(x, y, z)));
export const rough = (a: Field, amount: number, scale: number): Field => F(a.lo.map((v) => v - amount) as P3, a.hi.map((v) => v + amount) as P3, (x, y, z) => a.at(x, y, z) + (noise(x / scale, y / scale, z / scale) - 0.5) * 2 * amount);
/** Smooth noise from 0 to 1. */
export function noise(x: number, y: number, z: number) {
  const a = Math.floor(x), b = Math.floor(y), c = Math.floor(z), s = (t: number) => t * t * (3 - 2 * t), u = s(x - a), v = s(y - b), w = s(z - c), m = (p: number, q: number, t: number) => p + (q - p) * t;
  const h = (i: number, j: number, k: number) => hash3(a + i + 911, b + j + 577, c + k + 313);
  return m(m(m(h(0, 0, 0), h(1, 0, 0), u), m(h(0, 1, 0), h(1, 1, 0), u), v), m(m(h(0, 0, 1), h(1, 0, 1), u), m(h(0, 1, 1), h(1, 1, 1), u), v), w);
}

/** Local axes for a head, hand or prow: forward (yaw 0 = towards +z, 90 = +x; pitch up is positive), up and right. */
export function frame(o: P3, yaw: number, pitch = 0) {
  const a = (yaw * Math.PI) / 180, e = (pitch * Math.PI) / 180, f: P3 = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)], r: P3 = [Math.cos(a), 0, -Math.sin(a)];
  const u: P3 = [-Math.sin(a) * Math.sin(e), Math.cos(e), -Math.cos(a) * Math.sin(e)];
  const p = (fw: number, up: number, rt: number): P3 => [0, 1, 2].map((k) => o[k] + f[k] * fw + u[k] * up + r[k] * rt) as P3;
  return Object.assign(p, { r: (fw: number, up: number, rt: number, rad: number) => [...p(fw, up, rt), rad], /** Back from world to local. */ inv: (x: number, y: number, z: number) => { const d = [x - o[0], y - o[1], z - o[2]], dot = (v: P3) => v[0] * d[0] + v[1] * d[1] + v[2] * d[2]; return [dot(f), dot(u), dot(r)] as P3; } });
}

/** What to place somewhere: a block, a block with facing and half, or nothing. */
export type Put = string | [string, number, number?] | null | undefined | false;
export type Paint = string | ((x: number, y: number, z: number) => Put);
/** Blocks mixed in patches, the way stone weathers. Weights are relative. */
export const patches = (scale: number, ...list: [string, number][]): ((x: number, y: number, z: number) => string) => {
  const sum = list.reduce((t, l) => t + l[1], 0);
  return (x, y, z) => { let v = Math.min(0.999, Math.max(0, (noise(x / scale, y / scale, z / scale) * 0.7 + hash3(x, y, z) * 0.3 - 0.18) / 0.64)) * sum; for (const [b, w] of list) if ((v -= w) < 0) return b; return list[list.length - 1][0]; };
};

export interface RoomSpec { name: string; kind: RoomKind; y: number; h: number; at: [number, number]; floor?: string; /** Rooms open to the sky or to a gallery say where they end. */ where?: (x: number, z: number) => boolean }
export interface Look { ground?: string; sky?: string; dusk?: boolean; /** Where the camera stands, in degrees around from the front. */ turn?: number; /** How far the camera looks down, in radians. */ rise?: number }

const middle = (c: number[]) => [ux, uz].map((f) => { const v = c.map(f); return Math.round((least(v) + most(v)) / 2); });

/** Someone building a wonder: shapes go in, steps come out. */
export class Sculptor {
  s: Shell; g: Grid;
  /** Air that must stay air: doorways, stairs and head room. */
  keep = new Set<number>();
  rooms: Room[] = [];
  private limits = new Map<number, number>();
  private more = new Map<number, string>();
  constructor(public style: string, public name: string, public r: Rng, public look: Look = {}) {
    const st = styleById(style);
    this.s = new Shell(st, { vols: [{ x: -1, z: -1, w: 3, d: 3, shape: 'rect', S: 1, grow: [0], roof: 'flat', axis: 1, voids: [], rooms: [[]], windows: 'none', label: name }], door: 0, doorW: 1, raise: 0, H: 5, extras: [] }, 0, r, 'wonder');
    this.s.ground = look.ground ?? st.ground;
    this.g = this.s.g;
  }
  get p() { return this.s.p; }

  /** Start a step. Big ones are cut into bands of layers afterwards; `more` is what the later bands say. */
  step(phase: Phase, title: string, text: string, fn: () => void, o: { tip?: string; cut?: number; more?: string; limit?: number } = {}) {
    this.s.begin(phase, title, text, o.tip, o.cut ?? null);
    const i = this.s.steps.length - 1;
    this.limits.set(i, o.limit ?? 800); if (o.more) this.more.set(i, o.more);
    fn();
  }
  set(x: number, y: number, z: number, b: Put, over = true) {
    x = Math.round(x); y = Math.round(y); z = Math.round(z);
    if (!b || y < -1 || this.keep.has(key(x, y, z)) || (!over && this.g.has(x, y, z))) return;
    if (typeof b === 'string') this.g.set(x, y, z, b); else this.g.set(x, y, z, b[0], b[1], b[2] ?? 0);
  }
  /** Fill a flat patch, up to `reach` blocks from the middle of the plot. */
  flat(y: number, on: (x: number, z: number) => boolean, b: Paint, reach = 40, over = false) { for (let z = -reach; z <= reach; z++) for (let x = -reach; x <= reach; x++) if (on(x, z)) this.set(x, y, z, typeof b === 'function' ? b(x, y, z) : b, over); }
  put(x: number, y: number, z: number, b: Put) { this.set(x, y, z, b, false); }
  /** Keep a box free of blocks for good. */
  hole(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) {
    for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) for (let z = Math.min(z0, z1); z <= Math.max(z0, z1); z++) for (let y = y0; y <= y1; y++) { this.keep.add(key(x, y, z)); this.g.del(x, y, z); this.s.air.add(y * 65536 + k2(x, z)); }
  }
  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, b: Paint, over = true) {
    for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) for (let z = Math.min(z0, z1); z <= Math.max(z0, z1); z++) for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) this.set(x, y, z, typeof b === 'function' ? b(x, y, z) : b, over);
  }
  /** Skin of a body, one block thick and without gaps (or the whole body). */
  skin(f: Field, b: Paint, o: { solid?: boolean; /** Walls only, no floor or lid. */ side?: boolean; /** Leave out blocks that only touch the air at an edge. Good for leaves and rock. */ thin?: boolean; over?: boolean; from?: number; to?: number } = {}) {
    const lo = f.lo.map((v) => Math.floor(v) - 1), hi = f.hi.map((v) => Math.ceil(v) + 1);
    // Only the asked-for layers matter, and one more on each side to see where the skin is.
    const bot = lo[1]; lo[1] = Math.max(lo[1], (o.from ?? -1) - 1); hi[1] = Math.min(hi[1], (o.to ?? 1e9) + 1); if (hi[1] < lo[1]) return;
    const n = hi.map((v, k) => v - lo[k] + 1), [w, h, d] = n;
    const at = new Uint8Array(w * h * d), ix = (x: number, y: number, z: number) => (y * d + z) * w + x;
    for (let y = 0; y < h; y++) for (let z = 0; z < d; z++) for (let x = 0; x < w; x++) if (f.at(x + lo[0], y + lo[1], z + lo[2]) <= 0) at[ix(x, y, z)] = 1;
    const y0 = Math.max(lo[1], o.from ?? -1), y1 = Math.min(hi[1], o.to ?? 1e9);
    for (let y = y0 - lo[1]; y <= y1 - lo[1]; y++) for (let z = 0; z < d; z++) for (let x = 0; x < w; x++) {
      if (!at[ix(x, y, z)]) continue;
      if (!o.solid) {
        let out = false; const v = o.side ? 0 : 1;
        for (let a = -1; a <= 1 && !out; a++) for (let e = -v; e <= v && !out; e++) for (let c = -1; c <= 1; c++) { if (o.thin && Math.abs(a) + Math.abs(e) + Math.abs(c) > 1) continue; const X = x + a, Y = y + e, Z = z + c; if (Y < 0 && lo[1] > bot) continue; if (X < 0 || Y < 0 || Z < 0 || X >= w || Y >= h || Z >= d || !at[ix(X, Y, Z)]) { out = true; break; } }
        if (!out) continue;
      }
      const X = x + lo[0], Y = y + lo[1], Z = z + lo[2];
      this.set(X, Y, Z, typeof b === 'function' ? b(X, Y, Z) : b, o.over ?? false);
    }
  }
  /** Change the paint of blocks that already stand, such as stripes or windows. */
  repaint(f: Field, b: (x: number, y: number, z: number, was: string) => Put) {
    for (const c of [...this.g.cells.values()]) if (c.x >= f.lo[0] - 1 && c.x <= f.hi[0] + 1 && c.y >= f.lo[1] - 1 && c.y <= f.hi[1] + 1 && c.z >= f.lo[2] - 1 && c.z <= f.hi[2] + 1 && f.at(c.x, c.y, c.z) <= 0) { const n = b(c.x, c.y, c.z, c.b); if (n) { const st = this.g.step; this.g.step = c.step; this.set(c.x, c.y, c.z, n); this.g.step = st; } }
  }
  /** A rope, spar or edge: blocks that touch face to face from one end to the other. */
  line(a: readonly number[], b: readonly number[], p: Paint, over = false) {
    let [x, y, z] = a.map(Math.round); const e = b.map(Math.round), d = [e[0] - x, e[1] - y, e[2] - z], n = Math.abs(d[0]) + Math.abs(d[1]) + Math.abs(d[2]), o = [x, y, z];
    for (let i = 0; i <= n; i++) {
      this.set(x, y, z, typeof p === 'function' ? p(x, y, z) : p, over);
      if (i === n) break;
      const at = [x, y, z]; let best = -1, err = -1;
      for (let k = 0; k < 3; k++) { const q = (d[k] / n) * (i + 1) - (at[k] - o[k]), v = q * Math.sign(d[k]); if (d[k] && v > err) { err = v; best = k; } }
      if (best === 0) x += Math.sign(d[0]); else if (best === 1) y += Math.sign(d[1]); else z += Math.sign(d[2]);
    }
  }
  rope(pts: number[][], p: Paint, over = false) { for (let i = 0; i < pts.length - 1; i++) this.line(pts[i], pts[i + 1], p, over); }
  /** A thin sheet across three corners: wings, sails, fins. */
  sheet(a: readonly number[], b: readonly number[], c: readonly number[], p: Paint, over = false) {
    const s = (q: readonly number[], r: readonly number[]) => [q[0] - r[0], q[1] - r[1], q[2] - r[2]], u = s(b, a), v = s(c, a), x3 = (q: number[], r: number[]) => [q[1] * r[2] - q[2] * r[1], q[2] * r[0] - q[0] * r[2], q[0] * r[1] - q[1] * r[0]], dot = (q: number[], r: number[]) => q[0] * r[0] + q[1] * r[1] + q[2] * r[2];
    const n = x3(u, v), nn = dot(n, n) || 1, t = (Math.abs(n[0]) + Math.abs(n[1]) + Math.abs(n[2])) / 2, lo = [0, 1, 2].map((k) => Math.floor(Math.min(a[k], b[k], c[k]))), hi = [0, 1, 2].map((k) => Math.ceil(Math.max(a[k], b[k], c[k]))), L = Math.sqrt(nn), slack = 0.6 / Math.max(1, Math.sqrt(L));
    for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++) for (let x = lo[0]; x <= hi[0]; x++) {
      const w = [x - a[0], y - a[1], z - a[2]];
      if (Math.abs(dot(w, n)) > t) continue;
      const g = dot(x3(u, w), n) / nn, be = dot(x3(w, v), n) / nn;
      if (g < -slack || be < -slack || g + be > 1 + slack) continue;
      this.set(x, y, z, typeof p === 'function' ? p(x, y, z) : p, over);
    }
  }
  /** A surface that gives one depth for every (u, y), filled so it has no gaps: sails and curtains. */
  billow(us: [number, number], ys: [number, number], at: (u: number, y: number) => number | null, put: (u: number, y: number, d: number) => [number, number, number], p: Paint) {
    for (let y = ys[0]; y <= ys[1]; y++) for (let u = us[0]; u <= us[1]; u++) {
      const d = at(u, y); if (d === null) continue; const a = Math.round(d); let lo = a;
      for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const q = at(u + i, y + j); if (q !== null) lo = Math.min(lo, Math.round(q)); }
      for (let k = lo; k <= a; k++) { const [x, Y, z] = put(u, y, k); this.set(x, Y, z, typeof p === 'function' ? p(u, y, k) : p, false); }
    }
  }
  /** Steps that climb around a post in a 3 by 3 shaft. y0 and y1 are the levels you stand on. */
  spiral(cx: number, cz: number, y0: number, y1: number, b: { post: string; stair: string; full: string }, turn = 0) {
    const ring = [[-1, -1, 0], [0, -1, 1], [1, -1, 1], [1, 0, 2], [1, 1, 2], [0, 1, 3], [-1, 1, 3], [-1, 0, 0]];
    this.hole(cx - 1, y0, cz - 1, cx + 1, y1 + 2, cz + 1);
    const open = (x: number, y: number, z: number) => this.keep.delete(key(x, y, z));
    for (let y = y0; y <= y1; y++) { open(cx, y, cz); this.set(cx, y, cz, b.post); }
    for (let i = 0; y0 + i < y1; i++) {
      const [a, c, f] = ring[(i + turn) % 8], x = cx + a, z = cz + c, y = y0 + i;
      open(x, y, z); this.set(x, y, z, [b.stair, f]);
      if (a && c && y > y0) { open(x, y - 1, z); this.set(x, y - 1, z, b.full); }
    }
  }
  /** Ladder facing f, on blocks that must stand behind it. */
  ladder(x: number, z: number, y0: number, y1: number, f: number, post?: string) {
    for (let y = y0; y < y1; y++) { if (post) this.put(x - DX[f], y, z - DZ[f], post); this.keep.delete(key(x, y, z)); this.set(x, y, z, ['ladder', f]); this.s.air.add(y * 65536 + k2(x, z)); }
    for (let y = y1; y < y1 + 3; y++) this.hole(x, y, z, x, y, z);
  }
  /** Air around a point at foot height, up to the walls. Doorways count as walls. */
  private flood(q: RoomSpec): Set<number> {
    const free = (x: number, z: number) => (!q.where || q.where(x, z)) && [0, 1].every((i) => !this.g.has(x, q.y + i, z) && !this.keep.has(key(x, q.y + i, z)));
    const [x, z] = q.at.map(Math.round), out = new Set<number>(), todo = [k2(x, z)];
    if (!free(x, z)) throw new Error(`${this.name}: the ${q.name} starts inside a block at ${x},${q.y},${z} (${this.g.get(x, q.y, z)?.b ?? this.g.get(x, q.y + 1, z)?.b ?? 'kept free or out of bounds'})`);
    out.add(todo[0]);
    while (todo.length) { const c = todo.pop()!; for (const o of [1, -1, 256, -256]) { const n = c + o; if (out.has(n) || !free(ux(n), uz(n))) continue; out.add(n); todo.push(n); if (out.size > 3400) throw new Error(`${this.name}: the ${q.name} has a gap in its walls`); } }
    return out;
  }
  /** Floors, ladders between the rooms, furniture and lamps. `links` are pairs of room numbers, lower room first. */
  fitOut(specs: RoomSpec[], links: [number, number][] = []) {
    const { s, g } = this, p = s.p, listed = (n: string[]) => (n.length > 1 ? `${n.slice(0, -1).join(', ')} and the ${n[n.length - 1]}` : n[0]);
    const cells = specs.map((q) => this.flood(q)), ys = [...new Set(specs.map((q) => q.y))].sort((a, b) => a - b);
    for (const y of ys) {
      const here = specs.map((_q, i) => i).filter((i) => specs[i].y === y), own = here.map((i) => cells[i]), gaps = part(own, here.map((i) => k2(Math.round(specs[i].at[0]), Math.round(specs[i].at[1]))));
      here.forEach((i, n) => { cells[i] = own[n]; });
      for (const c of gaps) for (const k of [0, 1]) s.air.add((y + k) * 65536 + c);
    }
    // The largest halls get a round pattern in the middle of the floor.
    const mids = cells.map((c) => middle([...c])), star = `${p.accent}_concrete`;
    const rose = (i: number, x: number, z: number) => { const a = x - mids[i][0], b = z - mids[i][1], d = Math.hypot(a, b); return cells[i].size < 600 || d > 5.6 || !cells[i].has(k2(x, z)) ? null : d < 1.2 ? 'gold_block' : d > 4.6 || Math.abs(Math.sin(Math.atan2(b, a) * 4)) < 0.42 - d * 0.03 ? star : null; };
    for (const y of ys) {
      const here = specs.map((q, i) => i).filter((i) => specs[i].y === y), used = new Set<string>();
      const edge = (i: number) => { const all = new Set(cells[i]); for (const c of cells[i]) for (const o of [1, -1, 256, -256]) if (!g.has(ux(c + o), y, uz(c + o)) && !this.keep.has(key(ux(c + o), y, uz(c + o))) && (!specs[i].where || specs[i].where!(ux(c + o), uz(c + o)))) all.add(c + o);
        // Under a dome the wall one layer down stands further out, so the floor has to reach under it.
        for (let n = 0; n < 3; n++) for (const c of [...all]) if (!g.has(ux(c), y - 1, uz(c))) for (const o of [1, -1, 256, -256]) if (g.has(ux(c + o), y, uz(c + o)) && !g.has(ux(c + o), y - 1, uz(c + o))) all.add(c + o);
        // A doorway needs a floor too. Upstairs you would fall through the gap, on the ground you would see bare grass. Outdoors, with nothing overhead, the ground stays as it is.
        { const lid = (c: number) => { for (let k = 2; k < 90; k++) if (g.has(ux(c), y + k, uz(c))) return true; return specs.some((q, j) => q.y > y && cells[j].has(c)); };
          const door = (c: number) => [0, 1].every((k) => this.keep.has(key(ux(c), y + k, uz(c))) && !g.has(ux(c), y + k, uz(c))) && (y > 0 || lid(c)); let now = [...cells[i]]; for (let n = 0; n < (y > 0 ? 8 : 40) && now.length; n++) { const next: number[] = []; for (const c of now) for (const o of [1, -1, 256, -256]) if (!all.has(c + o) && door(c + o)) { all.add(c + o); next.push(c + o); } now = next; } }
        return all; };
      const lay = () => { for (const i of here) for (const c of edge(i)) if (!g.has(ux(c), y - 1, uz(c)) && !this.keep.has(key(ux(c), y - 1, uz(c)))) { const b = rose(i, ux(c), uz(c)) ?? specs[i].floor ?? p.floor; this.set(ux(c), y - 1, uz(c), b); used.add(b); } };
      this.step('floors', `Floor the ${listed(here.map((i) => specs[i].name))}`, '', lay, { cut: most(here.map((i) => specs[i].y + specs[i].h)), limit: 1e9 });
      const st = s.steps[s.steps.length - 1]; st.text = `Fill everything between the walls ${y > 0 ? `at a height of ${y} blocks` : 'one block into the ground'} with ${[...used].map(nice).join(' and ')}. The floor runs right up to the walls all the way around.${used.has(star) && used.has('gold_block') ? ' The bright blocks make a round pattern in the middle, so lay those first.' : ''}`;
      if (!used.size) s.steps.pop();
    }
    if (links.length) {
      this.step('floors', 'Join the floors with ladders', `Stand a post against each opening and fix ladders to it. They lead from the ${links.map(([a, b]) => `${specs[a].name} up to the ${specs[b].name}`).join(', from the ')}. Break the floor block at the top of each ladder so you can climb through.`, () => {
        for (const [a, b] of links) this.link(specs[a], specs[b], cells[a], cells[b]);
      }, { cut: most(links.map(([, b]) => specs[b].y + 1)), limit: 1e9, tip: 'Hold sneak to stop on a ladder.' });
    }
    // Furniture stays clear of doorways, stairs and ladders.
    const reserved = specs.map((q, i) => new Set([...cells[i]].filter((c) => { for (let a = -1; a <= 1; a++) for (let e = -1; e <= 1; e++) for (const y of [q.y - 1, q.y]) if (s.air.has(y * 65536 + c + a + e * 256)) return true; return false; })));
    for (const [i, q] of specs.entries()) if (cells[i].size > 380) this.grand(q, cells[i], reserved[i]);
    for (const [i, q] of specs.entries()) {
      const xs = [...cells[i]].map(ux), zs = [...cells[i]].map(uz), v = { label: q.name, S: 1, cx: (least(xs) + most(xs)) / 2, cz: (least(zs) + most(zs)) / 2 } as V;
      this.rooms.push({ v, k: i, kind: q.kind, cells: cells[i], y: q.y, name: q.name, ceil: q.y + q.h });
    }
    s.high = most([...g.cells.values()].map((c) => c.y)) + 2;
    for (const [i, room] of this.rooms.entries()) furnish(s, room, reserved[i]);
    light(s, this.rooms, reserved);
  }
  /** Columns with lamps. Without them a big room is just an empty box. */
  private grand(q: RoomSpec, cells: Set<number>, reserved: Set<number>) {
    const { g } = this, p = this.s.p, all = [...cells], thick = all.length > 850 ? 2 : 1, gap = thick > 1 ? 10 : 8, [cx, cz] = middle(all);
    const spots: [number, number, number][] = [];
    for (let i = -6; i < 6; i++) for (let j = -6; j < 6; j++) {
      const x = cx + i * gap + gap / 2, z = cz + j * gap + gap / 2; let top = 99, ok = true;
      for (let a = -2; a <= thick + 1 && ok; a++) for (let b = -2; b <= thick + 1 && ok; b++) { const c = k2(x + a, z + b); if (!cells.has(c) || reserved.has(c)) ok = false; }
      for (let a = 0; a < thick && ok; a++) for (let b = 0; b < thick && ok; b++) { let y = q.y; while (y < q.y + 26 && !g.has(x + a, y, z + b) && !this.keep.has(key(x + a, y, z + b))) y++; if (!g.has(x + a, y, z + b)) ok = false; else top = Math.min(top, y); }
      if (ok && top - q.y >= 5) spots.push([x, z, top]);
    }
    if (spots.length < 2) return;
    this.step('rooms', `Make the ${q.name} grand`, `Stand ${spots.length} columns of ${nice(p.post)} in straight rows, from the floor to the ceiling. Hang a lantern from a short arm on two sides of each.`, () => {
      for (const [x, z, top] of spots) {
        for (let a = 0; a < thick; a++) for (let b = 0; b < thick; b++) { this.box(x + a, q.y, z + b, x + a, top - 1, z + b, p.post, false); cells.delete(k2(x + a, z + b)); }
        const y = Math.min(top - 1, q.y + 5); for (const [a, b] of [[-1, 0], [thick, thick - 1]]) if (!g.has(x + a, y, z + b) && !g.has(x + a, y - 1, z + b)) { this.set(x + a, y, z + b, p.post); this.set(x + a, y - 1, z + b, ['lantern', 0, 1]); }
      }
    }, { cut: q.y + q.h, limit: 1e9 });
  }
  private link(a: RoomSpec, b: RoomSpec, ca: Set<number>, cb: Set<number>) {
    const { g, s } = this, xs = [...ca].map(ux), zs = [...ca].map(uz), mx = xs.reduce((t, v) => t + v, 0) / xs.length, mz = zs.reduce((t, v) => t + v, 0) / zs.length;
    let best: [number, number, number, number] | null = null;
    for (const c of ca) {
      if (!cb.has(c)) continue;
      const x = ux(c), z = uz(c);
      for (let f = 0; f < 4; f++) {
        const px = x - DX[f], pz = z - DZ[f], fr = k2(x + DX[f], z + DZ[f]);
        if (!ca.has(fr) || !cb.has(fr)) continue;
        let ok = true, own = 0;
        for (let y = a.y; y < b.y + 2 && ok; y++) {
          const me = g.get(x, y, z), post = g.get(px, y, pz);
          if (me && y !== b.y - 1) ok = false;
          if (this.keep.has(key(x, y, z)) || s.air.has(y * 65536 + c) || s.air.has(a.y * 65536 + fr) || s.air.has(b.y * 65536 + fr)) ok = false;
          if (y < b.y && post && !block(post.b).solid) ok = false;
          if (y < b.y && this.keep.has(key(px, y, pz))) ok = false;
          if (y < b.y - 1 && !post) own++;
        }
        if (!ok) continue;
        const score = own * 6 - Math.hypot(x - mx, z - mz);
        if (!best || score < best[0]) best = [score, x, z, f];
      }
    }
    if (!best) throw new Error(`${this.name}: no place for a ladder from the ${a.name} to the ${b.name}`);
    const [, x, z, f] = best;
    this.g.del(x, b.y - 1, z);
    this.ladder(x, z, a.y, b.y, f, s.p.wood.planks);
    s.air.add(a.y * 65536 + k2(x + DX[f], z + DZ[f])); s.air.add(b.y * 65536 + k2(x + DX[f], z + DZ[f]));
  }
  /** Where the walk to the front door begins, on the ground. */
  start(x: number, z: number) { this.s.door = { x, z: z - 4, y: 1 }; }

  /** Thin parts can touch the rest only by an edge. Add the block that joins them, or drop crumbs that touch nothing. */
  mend() {
    const { g } = this, seen = new Set<number>(), six = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
    const grow = (from: number[]) => { const out: number[] = [], q = [...from]; for (const k of q) seen.add(k); while (q.length) { const k = q.pop()!; out.push(k); const c = g.cells.get(k)!; for (const [a, b, e] of six) { const n = key(c.x + a, c.y + b, c.z + e); if (!seen.has(n) && g.cells.has(n)) { seen.add(n); q.push(n); } } } return out; };
    grow([...g.cells.values()].filter((c) => c.y <= 0).map((c) => key(c.x, c.y, c.z)));
    let loose = [...g.cells.keys()].filter((k) => !seen.has(k));
    for (let guard = 0; loose.length && guard < 40; guard++) {
      let joined = false;
      for (const k of loose) {
        const c = g.cells.get(k); if (seen.has(k) || !c) continue;
        find: for (const [a, b, e] of [[1, 1, 0], [1, 0, 1], [0, 1, 1], [1, 1, 1]].flatMap(([p, q, r]) => [1, -1].flatMap((i) => [1, -1].flatMap((j) => [1, -1].map((l) => [p * i, q * j, r * l]))))) {
          const n = key(c.x + a, c.y + b, c.z + e); if (!seen.has(n) || !g.cells.has(n)) continue;
          const way = [[c.x + a, c.y, c.z], [c.x + a, c.y + b, c.z]].filter(([x, y, z]) => !g.has(x, y, z) && !(x === c.x && y === c.y && z === c.z));
          if (way.some(([x, y, z]) => this.keep.has(key(x, y, z)) || y < 0)) continue;
          for (const [x, y, z] of way) { const was = g.step; g.step = c.step; g.set(x, y, z, ['cube', 'glass', 'leaves'].includes(block(c.b).shape) ? c.b : 'stone', 0, 0); g.step = was; }
          grow([...way.map(([x, y, z]) => key(x, y, z)), k]); joined = true; break find;
        }
      }
      loose = loose.filter((k) => !seen.has(k));
      if (!joined) break;
    }
    for (const k of loose) g.cells.delete(k);
    return loose.length;
  }
  crumbs = 0;
  /** Cut the big steps into bands of layers a person can follow, in the order they can be built. */
  finish() {
    this.crumbs = this.mend();
    const { s, g } = this, order = s.steps.map((st, i) => ({ st, i })).sort((a, b) => PHASES.indexOf(a.st.phase) - PHASES.indexOf(b.st.phase));
    const mine = new Map<number, ReturnType<Grid['get']>[]>(); for (const c of g.cells.values()) { if (!mine.has(c.step)) mine.set(c.step, []); mine.get(c.step)!.push(c); }
    const built = new Grid(), steps: StepInfo[] = [];
    const place = (list: NonNullable<ReturnType<Grid['get']>>[]) => { let todo = list; for (;;) { const rest = todo.filter((c) => { if (!placeable(built, c, s.ground)) return true; built.cells.set(key(c.x, c.y, c.z), c); return false; }); if (rest.length === todo.length || !rest.length) return rest; todo = rest; } };
    for (const { st, i } of order) {
      const cells = (mine.get(i) ?? []) as NonNullable<ReturnType<Grid['get']>>[];
      if (!cells.length) continue;
      const n = Math.ceil(cells.length / (this.limits.get(i) ?? 1e9)), high = most(cells.map((c) => c.y)), low = least(cells.map((c) => c.y));
      if (n < 2 || high - low < 2) { place(cells); steps.push(st); for (const c of cells) c.step = steps.length - 1; continue; }
      const per = new Map<number, typeof cells>(); for (const c of cells) { if (!per.has(c.y)) per.set(c.y, []); per.get(c.y)!.push(c); }
      const bands: typeof cells[] = [[]]; const goal = cells.length / n;
      for (let y = low; y <= high; y++) { const row = per.get(y) ?? []; const cur = bands[bands.length - 1]; if (cur.length && cur.length + row.length / 2 > goal && bands.length < n) bands.push([...row]); else cur.push(...row); }
      let left: typeof cells = []; const done: typeof cells[] = [];
      for (const [q, b] of bands.entries()) { const all = [...b, ...left]; left = place(all); const now = q === bands.length - 1 ? all : all.filter((c) => !left.includes(c)); if (now.length) done.push(now); }
      const up = (y: number) => (y < 0 ? 'one block into the ground' : `${y + 1}`);
      done.forEach((b, q) => {
        const lo = least(b.map((c) => c.y)), hi = most(b.map((c) => c.y)), span = lo < 0 ? `This part goes from ${up(lo)} up to layer ${up(hi)}.` : lo === hi ? `This part is layer ${up(lo)}.` : `This part covers layers ${up(lo)} to ${up(hi)}, counted from the ground.`;
        steps.push({ ...st, title: done.length > 1 ? `${st.title}, part ${q + 1} of ${done.length}` : st.title, text: `${q ? (this.more.get(i) ?? 'Keep following the layer grid. The outline shifts a little on every layer.') : st.text} ${span}` });
        for (const c of b) c.step = steps.length - 1;
      });
    }
    s.steps = steps;
  }
}
export { DX, DZ, hash3, key, k2, ux, uz };
/** Ground plan of a round patch with a ragged edge. */
export const patchOf = (x: number, z: number, r: number, amount: number, scale = 5) => (a: number, c: number) => Math.hypot(a - x, c - z) <= r + (noise(a / scale, 7, c / scale) - 0.5) * 2 * amount;
/** Visit the cells of a circle's rim in order: angle in turns, and the cell. */
export function sculptRing(r: number, fn: (x: number, z: number, turn: number) => void, seen = new Set<string>()) {
  const n = Math.ceil(r * 14); for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, x = Math.round(Math.cos(a) * r), z = Math.round(Math.sin(a) * r), k = `${x},${z}`; if (!seen.has(k)) { seen.add(k); fn(x, z, i / n); } }
}
