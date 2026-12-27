import { block } from './blocks';

/** f: facing (0 north -z, 1 east +x, 2 south +z, 3 west -x); for logs the axis (0 y, 1 x, 2 z).
 *  h: variant (slab/stairs/trapdoor/lantern: 0 bottom, 1 top; trapdoor 2 = open against the wall behind it). */
export interface Cell { x: number; y: number; z: number; b: string; f: number; h: number; step: number }

export const DX = [0, 1, 0, -1];
export const DZ = [-1, 0, 1, 0];
export const opp = (f: number) => (f + 2) & 3;
export const key = (x: number, y: number, z: number) => (y + 8) * 65536 + (z + 128) * 256 + (x + 128);

export class Grid {
  cells = new Map<number, Cell>();
  step = 0;
  get(x: number, y: number, z: number) { return this.cells.get(key(x, y, z)); }
  has(x: number, y: number, z: number) { return this.cells.has(key(x, y, z)); }
  /** Place or replace. The cell always belongs to the step that placed it last. */
  set(x: number, y: number, z: number, b: string, f = 0, h = 0) {
    block(b);
    if (y < -1) return;
    const k = key(x, y, z);
    this.cells.delete(k);
    this.cells.set(k, { x, y, z, b, f, h, step: this.step });
  }
  /** Change a block that is already there without moving it to another step. */
  swap(x: number, y: number, z: number, b: string) { block(b); const c = this.get(x, y, z); if (c) c.b = b; }
  /** Place only where there is still air. */
  put(x: number, y: number, z: number, b: string, f = 0, h = 0) {
    if (this.has(x, y, z)) return false;
    this.set(x, y, z, b, f, h);
    return true;
  }
  del(x: number, y: number, z: number) { this.cells.delete(key(x, y, z)); }
  solid(x: number, y: number, z: number) {
    const c = this.get(x, y, z);
    return y < 0 ? true : !!c && block(c.b).solid;
  }
}

/** Small deterministic random source, so a build is identical on every machine. */
export class Rng {
  private s: number;
  constructor(seed: number) { this.s = seed >>> 0 || 1; }
  next() {
    this.s = (this.s + 0x6d2b79f5) >>> 0;
    let t = this.s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  int(a: number, b: number) { return a + Math.floor(this.next() * (b - a + 1)); }
  pick<T>(a: readonly T[]): T { return a[Math.floor(this.next() * a.length)]; }
  chance(p: number) { return this.next() < p; }
  shuffle<T>(a: readonly T[]): T[] {
    const r = [...a];
    for (let i = r.length - 1; i > 0; i--) { const j = this.int(0, i); [r[i], r[j]] = [r[j], r[i]]; }
    return r;
  }
}
/** Position noise for texture mixing, independent of generation order. */
export const hash3 = (x: number, y: number, z: number) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647 ^ 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

/** Smallest and largest of a list. Math.min(...list) runs out of stack on lists as long as these, first of all in a worker. */
export const least = (l: Iterable<number>) => { let m = Infinity; for (const v of l) if (v < m) m = v; return m; };
export const most = (l: Iterable<number>) => { let m = -Infinity; for (const v of l) if (v > m) m = v; return m; };
