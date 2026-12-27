import { ball, hash3, type Put, type RoomSpec, type Sculptor } from '../sculpt';
import { mod } from './prodigies';

/** One box of a house. Wings may overlap: walls that end up inside another wing are left out. */
export interface Wing { x0: number; z0: number; x1: number; z1: number; y0?: number; y1: number; id?: string }
/** A place on an outside wall. `c` counts from the middle of the face, `v` from the foot of the wing. Sides: 0 front, 1 right, 2 back, 3 left. */
export interface Spot { c: number; half: number; v: number; x: number; y: number; z: number; side: number; wing: Wing }
/** Height of a roof above each column, or NO where there is none. */
export type Cap = ((x: number, z: number) => number) & { /** Its sides are closed down to the roof below, as on a small roof window. */ closed?: (x: number, z: number) => boolean };
export const NO = -1e9;
type Slope = (d: number) => number;
const slope = (s: number | Slope): Slope => (typeof s === 'number' ? (d) => d * s : s);
export const wing = (cx: number, cz: number, hx: number, hz: number, y1: number, y0 = 0, id = ''): Wing => ({ x0: cx - hx, x1: cx + hx, z0: cz - hz, z1: cz + hz, y0, y1, id });
export const mirror = (a: Wing): Wing => ({ ...a, x0: -a.x1, x1: -a.x0 });
const under = (a: Wing, x: number, z: number, edge = 0) => x > a.x0 - edge && x < a.x1 + edge && z > a.z0 - edge && z < a.z1 + edge;

export function walls(w: Sculptor, wings: Wing[], paint: (s: Spot) => Put, o: { from?: number; to?: number; /** Draw this far outside the wall: frames, sills and beams. */ out?: number; /** Roofs the walls grow up to, for gable ends. */ caps?: Cap[]; over?: boolean } = {}) {
  const out = o.out ?? 0;
  for (const a of wings) {
    const y0 = a.y0 ?? 0, mx = (a.x0 + a.x1) / 2, mz = (a.z0 + a.z1) / 2, hx = (a.x1 - a.x0) / 2, hz = (a.z1 - a.z0) / 2;
    const column = (x: number, z: number, side: number, c: number, half: number, wx: number, wz: number) => {
      const lid = o.caps ? Math.max(...o.caps.map((f) => Math.round(f(wx, wz)))) - (out ? 3 : 2) : a.y1;
      for (let y = Math.max(y0, o.from ?? -9); y <= Math.min(Math.max(a.y1, lid), o.to ?? 999); y++) {
        if (wings.some((b) => b !== a && under(b, x, z, out ? 1 : 0) && ((y > a.y1 && b.y1 >= a.y1) || (y >= (b.y0 ?? 0) && y <= b.y1)))) continue;
        w.set(x, y, z, paint({ c, half, v: y - y0, x, y, z, side, wing: a }), o.over ?? !out);
      }
    };
    for (let x = a.x0; x <= a.x1; x++) { column(x, a.z1 + out, 0, x - mx, hx, x, a.z1); column(x, a.z0 - out, 2, x - mx, hx, x, a.z0); }
    for (let z = a.z0 + (out ? 0 : 1); z <= a.z1 - (out ? 0 : 1); z++) { column(a.x1 + out, z, 1, z - mz, hz, a.x1, z); column(a.x0 - out, z, 3, z - mz, hz, a.x0, z); }
  }
}
/** Windows in even rows: 'g' for glass, 'l' and 's' for what lies above and below, 'f' for the sides. */
export function pane(s: Spot, o: { p: number; w: number; fl: number; lo: number; hi: number; arch?: number; edge?: number }): '' | 'g' | 'f' | 'l' | 's' {
  const n = Math.round(s.c / o.p), k = Math.abs(s.c - n * o.p), f = mod(s.v, o.fl), top = o.hi - Math.round((o.arch ?? 0) * k);
  if (Math.abs(n * o.p) + o.w + 1 > s.half - (o.edge ?? 1) || k > o.w + 1) return '';
  if (k <= o.w && f >= o.lo && f <= top) return 'g';
  return f === o.lo - 1 ? 's' : f >= o.lo && f <= top + 1 && f <= o.hi + 1 ? (k <= o.w || f === top + 1 ? 'l' : 'f') : '';
}
/** A flat layer of blocks over a whole wing. */
export const slab = (w: Sculptor, a: Wing, y: number, b: string | ((x: number, y: number, z: number) => Put), grow = 0) => w.box(a.x0 - grow, y, a.z0 - grow, a.x1 + grow, y, a.z1 + grow, b, false);

/** Two slopes. `ridge` says which way the top beam runs, `o` how far the roof sticks out, `e` how far past the ends. */
export function gable(a: Wing, y: number, ridge: 'x' | 'z', pitch: number | Slope, o = 2, e = o): Cap {
  const f = slope(pitch), mx = (a.x0 + a.x1) / 2, mz = (a.z0 + a.z1) / 2, hx = (a.x1 - a.x0) / 2, hz = (a.z1 - a.z0) / 2;
  return (x, z) => { const [d, q] = ridge === 'z' ? [hx - Math.abs(x - mx), hz - Math.abs(z - mz)] : [hz - Math.abs(z - mz), hx - Math.abs(x - mx)]; return d < -o || q < -e ? NO : y + f(d); };
}
export function hip(a: Wing, y: number, pitch: number | Slope, o = 2): Cap {
  const f = slope(pitch), mx = (a.x0 + a.x1) / 2, mz = (a.z0 + a.z1) / 2, hx = (a.x1 - a.x0) / 2, hz = (a.z1 - a.z0) / 2;
  return (x, z) => { const d = Math.min(hx - Math.abs(x - mx), hz - Math.abs(z - mz)); return d < -o ? NO : y + f(d); };
}
export const round = (cx: number, cz: number, r: number, y: number, pitch: number | Slope): Cap => { const f = slope(pitch); return (x, z) => { const d = r - Math.hypot(x - cx, z - cz); return d < 0 ? NO : y + f(d); }; };

/** Lays the roofs. Where two meet, only the higher one shows, and steps are filled so there are no gaps. */
export function roofs(w: Sculptor, caps: Cap[], paint: (x: number, y: number, z: number, h: number) => Put, wings: Wing[] = [], t = 2, R = 76) {
  const best = (x: number, z: number): [number, Cap] => { let m = NO, c = caps[0]; for (const f of caps) { const v = f(x, z); if (v > m) { m = v; c = f; } } return [m < 0 ? NO : Math.round(m), c]; };
  for (let x = -R; x <= R; x++) for (let z = -R; z <= R; z++) {
    const [y1, mine] = best(x, z); if (y1 === NO || wings.some((a) => under(a, x, z, 1) && a.y1 > y1)) continue;
    let y0 = y1 - t + 1; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const own = mine(x + a, z + b), n = own !== NO ? Math.round(own) : mine.closed?.(x, z) ? best(x + a, z + b)[0] : NO; if (n !== NO) y0 = Math.min(y0, n + 1); }
    for (let y = y0; y <= y1; y++) w.put(x, y, z, paint(x, y, z, y1));
  }
}
/** A little house front in a roof. Add the cap to the roofs, then call `face` when the roof lies. dir: 0 front, 1 right, 2 back, 3 left. */
export function dormer(x: number, z: number, dir: number, y: number, half: number, deep: number, pitch = 1.2) {
  const [dx, dz] = [[0, 1], [1, 0], [0, -1], [-1, 0]][dir], top = y + half * pitch;
  const cap: Cap = (a, b) => { const d = -((a - x) * dx + (b - z) * dz), u = Math.abs((a - x) * dz + (b - z) * dx); return u > half + 1 || d < -1 || d > deep ? NO : top - u * pitch + 1; };
  cap.closed = (a, b) => (a - x) * dx + (b - z) * dz <= 0; // Not the row in front, or tiles would hang over the window.
  const face = (w: Sculptor, foot: number, wall: string, glass: string, frame: string) => { for (let u = -half; u <= half; u++) { const a = x + u * Math.abs(dz), b = z + u * Math.abs(dx), hi = Math.round(cap(a, b)) - 2; for (let q = foot; q <= hi; q++) w.set(a, q, b, Math.abs(u) === half || q === foot || q === hi ? frame : Math.abs(u) < half - 1 && q > foot + 1 && q < hi ? glass : wall); } };
  return { cap, face };
}
export function chimney(w: Sculptor, x: number, z: number, y0: number, y1: number, b: string | ((x: number, y: number, z: number) => Put), cap: string, r = 1) {
  w.box(x - r, y0, z - r, x + r, y1, z + r, b); w.box(x - r - 1, y1 - 2, z - r - 1, x + r + 1, y1 - 2, z + r + 1, cap, false); w.box(x - r, y1 + 1, z - r, x + r, y1 + 1, z + r, (a, _y, c) => (Math.abs(a - x) === r || Math.abs(c - z) === r ? cap : null));
}
/** An inside wall with a doorway. The doorway is given by its middle. */
export function divide(w: Sculptor, x0: number, z0: number, x1: number, z1: number, y0: number, y1: number, b: string, doors: number[], half = 1, high = 4) {
  for (const d of doors) x0 === x1 ? w.hole(x0, y0, d - half, x0, y0 + high - 1, d + half) : w.hole(d - half, y0, z0, d + half, y0 + high - 1, z0);
  w.box(x0, y0, z0, x1, y1, z1, b, false);
  for (const d of doors) x0 === x1 ? w.box(x0, y0 - 1, d - half, x0, y0 - 1, d + half, w.p.floor, false) : w.box(d - half, y0 - 1, z0, d + half, y0 - 1, z0, w.p.floor, false);
}
/** The way in: a clear opening and a frame around it. */
export function entry(w: Sculptor, z: number, half: number, high: number, frame: string, x = 0) {
  w.hole(x - half, 0, z - 2, x + half, high - 1, z + 2);
  for (let k = 0; k < 2; k++) w.box(x - half - 1 - k, 0, z + k, x + half + 1 + k, high + k, z + k, (a, y) => (Math.abs(a - x) > half || y >= high ? frame : null));
}
/** A round tower with a hat, hollow, built outside the wings it touches. */
export function turret(w: Sculptor, x: number, z: number, r: number, y0: number, y1: number, paint: (a: number, y: number, c: number, turn: number) => Put, wings: Wing[] = []) {
  for (let y = y0; y <= y1; y++) for (let a = -r - 1; a <= r + 1; a++) for (let c = -r - 1; c <= r + 1; c++) { const d = Math.hypot(a, c); if (d > r + 0.4 || (d <= r - 0.9 && y !== y0) || wings.some((q) => under(q, x + a, z + c) && y >= (q.y0 ?? 0) && y <= q.y1)) continue; w.set(x + a, y, z + c, paint(x + a, y, z + c, Math.atan2(a, c)), false); }
}
/** Clipped green walls for a garden. */
export const hedge = (w: Sculptor, x0: number, z0: number, x1: number, z1: number, h: number, b: string) => w.box(x0, 0, z0, x1, h - 1, z1, b, false);
export function roundTree(w: Sculptor, x: number, z: number, h: number, r: number, log: string, leaf: string) { w.box(x, 0, z, x, h, z, log); w.skin(ball(x, h + r - 1, z, r, r * 0.9, r), (a, y, c) => (hash3(a, y, c) < 0.04 ? null : leaf), { over: false }); }
/** A bed of flowers, one every few blocks. */
export const flowers = (w: Sculptor, x0: number, z0: number, x1: number, z1: number, kinds: string[]) => { for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) if (hash3(x, 3, z) < 0.45 && !w.g.has(x, -1, z)) w.put(x, 0, z, kinds[Math.floor(hash3(z, 5, x) * kinds.length)]); };
/** A stone basin with water in it and a jet in the middle. */
export function fountain(w: Sculptor, x: number, z: number, r: number, b: string, jet = 6) {
  w.flat(-1, (a, c) => Math.hypot(a - x, c - z) <= r - 0.6, 'water', 76, true); w.flat(0, (a, c) => { const d = Math.hypot(a - x, c - z); return d <= r + 0.5 && d > r - 0.6; }, b, 76);
  w.box(x, -1, z, x, jet, z, b); for (const [q, y] of [[3, Math.round(jet * 0.5)], [2, jet]]) w.flat(y, (a, c) => Math.hypot(a - x, c - z) <= q + 0.3, b, 76); w.box(x, jet + 1, z, x, jet + 3, z, 'light_blue_stained_glass'); w.set(x, jet + 4, z, 'sea_lantern');
}
/** Rooms side by side on one floor, floor after floor. Height counts up to the next floor. */
export const storeys = (F: number, floors: [string, RoomSpec['kind'], number, number][][]): RoomSpec[] => floors.flatMap((list, i) => list.map(([name, kind, x, z]) => ({ name, kind, y: i * F, h: F - 1, at: [x, z] as [number, number] })));
