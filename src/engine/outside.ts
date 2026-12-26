import { Shell, k2, ux, uz, type V } from './shell';

/** Shared helpers for everything that is placed around a finished shell. */
export type Fn = (s: Shell) => void;
export const airOut = (s: Shell, x: number, y: number, z: number) => y >= 0 && !s.g.has(x, y, z) && !s.within(x, y, z);
export const inLane = (s: Shell, x: number, y: number, z: number) => y < s.raise + 4 && s.lane.has(k2(x, z));
/** Place outside only: never inside a building, on top of something, or in front of the door. */
export function out(s: Shell, x: number, y: number, z: number, b: string, f = 0, h = 0) {
  if (!airOut(s, x, y, z) || inLane(s, x, y, z)) return false;
  return s.g.put(x, y, z, b, f, h);
}
/** Hang a lantern, but not from a slab or stair in the top half of its space: there is a gap below those. */
export function hang(s: Shell, x: number, y: number, z: number, b = 'lantern') { const up = s.g.get(x, y + 1, z); return !!up && !((up.b.endsWith('slab') || up.b.endsWith('stairs')) && up.h === 1) && s.g.put(x, y, z, b, 0, 1); }
export const mainVol = (s: Shell) => s.vols[s.plan.door];
export const biggest = (s: Shell) => s.vols.reduce((a, b) => (b.w * b.d * b.S > a.w * a.d * a.S ? b : a));
export const tallest = (s: Shell) => s.vols.reduce((a, b) => (b.S > a.S ? b : a));
export const bounds = (v: V, k: number) => { const xs = [...v.mask[k]].map(ux), zs = [...v.mask[k]].map(uz); return { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) }; };
/** Height up to which the outer wall stays in line with the ground floor. */
export const flushTop = (s: Shell, v: V) => { const k = v.grow.findIndex((g) => g < v.grow[0]); return s.plane(k < 0 ? v.S : k); };
export const winHit = (s: Shell, x: number, y: number, z: number) => s.winAt.has(y * 65536 + k2(x, z));
export const roofTop = (s: Shell, x: number, z: number) => { for (let y = 90; y >= 0; y--) if (s.g.has(x, y, z)) return y; return -1; };
/** The plot: everything in the yard, and the wall around it, stays inside this box. */
export function plot(s: Shell) {
  const f = [...s.footprint(2)], xs = f.map(ux), zs = f.map(uz);
  const big = s.plan.extras.includes('curtain') ? 3 : 0;
  return { x0: Math.min(...xs) - 7 - big, x1: Math.max(...xs) + 7 + big, z0: Math.min(...zs) - 5 - big, z1: Math.max(...zs) + 9 + big };
}
