import { block } from '../engine/blocks';
import { DX, DZ, opp, type Cell } from '../engine/grid';

/** A box in sixteenths of a block. t overrides the texture on every face; faces are n, e, s, w, up, down. */
export interface Box { a: [number, number, number]; b: [number, number, number]; t?: string; front?: number; spin?: 0 | 1 | 2 }
export interface Model { boxes: Box[]; cross?: string }
type Get = (x: number, y: number, z: number) => Cell | undefined;

const B = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, t?: string): Box => ({ a: [x0, y0, z0], b: [x1, y1, z1], t });
/** Turn a box drawn for a block facing south so it faces f. */
const turn = (b: Box, f: number): Box => {
  const n = [2, 3, 0, 1][f]; let { a, b: c } = b;
  for (let i = 0; i < n; i++) { const [x0, y0, z0] = a, [x1, y1, z1] = c; a = [16 - z1, y0, x0]; c = [16 - z0, y1, x1]; }
  return { ...b, a, b: c };
};
const isStair = (c?: Cell) => !!c && block(c.b).shape === 'stairs';
const joins = (c: Cell | undefined, kind: string) => !!c && (block(c.b).solid || block(c.b).shape === kind || block(c.b).shape === 'glass' || (kind !== 'pane' && ['fence', 'wall'].includes(block(c.b).shape)) || (kind === 'pane' && block(c.b).shape === 'wall'));

/** Blocks with a grain, which can stand or lie along either axis. */
export const GRAIN = /_(log|stem)$|bamboo_block$|hay_block|pillar|basalt|bone_block/;
export function model(c: Cell, get: Get): Model {
  const d = block(c.b), { x, y, z, f, h } = c;
  const side = (k: number) => get(x + DX[k], y, z + DZ[k]);
  switch (d.shape) {
    case 'cube': case 'glass': case 'leaves': {
      const log = GRAIN.test(c.b);
      return { boxes: [{ ...B(0, 0, 0, 16, 16, 16), front: d.front ? f : undefined, spin: log ? (f as 0 | 1 | 2) : 0 }] };
    }
    case 'slab': return { boxes: [h ? B(0, 8, 0, 16, 16, 16) : B(0, 0, 0, 16, 8, 16)] };
    case 'stairs': {
      const lo = h ? 8 : 0, hi = h ? 0 : 8, base = B(0, lo, 0, 16, lo + 8, 16);
      // Corner shapes follow the neighbours, as they do in the game.
      const q = (n: boolean, e: boolean, s: boolean, w: boolean) => B(w ? 0 : 8, hi, n ? 0 : 8, e ? 16 : 8, hi + 8, s ? 16 : 8);
      const half = [q(true, true, false, true), q(true, true, true, false), q(false, true, true, true), q(true, false, true, true)][f];
      const quad = (p: number, r: number) => { const has = (k: number) => p === k || r === k; return B(has(1) ? 8 : 0, hi, has(2) ? 8 : 0, has(1) ? 16 : 8, hi + 8, has(2) ? 16 : 8); };
      const back = side(f), front = side(opp(f));
      if (isStair(back) && back!.h === h && back!.f % 2 !== f % 2 && !(isStair(side(opp(back!.f))) && side(opp(back!.f))!.f === f && side(opp(back!.f))!.h === h)) return { boxes: [base, quad(f, back!.f)] };
      if (isStair(front) && front!.h === h && front!.f % 2 !== f % 2 && !(isStair(side(front!.f)) && side(front!.f)!.f === f && side(front!.f)!.h === h)) return { boxes: [base, half, quad(opp(f), front!.f)] };
      return { boxes: [base, half] };
    }
    case 'fence': {
      const b = [B(6, 0, 6, 10, 16, 10)];
      for (let k = 0; k < 4; k++) if (joins(side(k), 'fence')) for (const yy of [6, 12]) b.push(turn(B(7, yy, 10, 9, yy + 3, 16), k));
      return { boxes: b };
    }
    case 'wall': {
      const j = [0, 1, 2, 3].map((k) => joins(side(k), 'wall')), up = get(x, y + 1, z), b: Box[] = [];
      const straight = (j[0] && j[2] && !j[1] && !j[3]) || (j[1] && j[3] && !j[0] && !j[2]);
      if (!straight || up) b.push(B(4, 0, 4, 12, 16, 12));
      j.forEach((on, k) => { if (on) b.push(turn(B(5, 0, straight && !up ? 8 : 12, 11, up ? 16 : 14, 16), k)); });
      return { boxes: b };
    }
    case 'pane': {
      const j = [0, 1, 2, 3].map((k) => joins(side(k), 'pane')), b: Box[] = [];
      if ((j[0] && j[2]) || (j[1] && j[3])) { if (j[0] && j[2]) b.push(B(7, 0, 0, 9, 16, 16)); if (j[1] && j[3]) b.push(B(0, 0, 7, 16, 16, 9)); } else b.push(B(7, 0, 7, 9, 16, 9));
      if (!(j[0] && j[2])) { if (j[0]) b.push(B(7, 0, 0, 9, 16, 7)); if (j[2]) b.push(B(7, 0, 9, 9, 16, 16)); }
      if (!(j[1] && j[3])) { if (j[1]) b.push(B(9, 0, 7, 16, 16, 9)); if (j[3]) b.push(B(0, 0, 7, 7, 16, 9)); }
      return { boxes: b };
    }
    case 'door': return { boxes: [turn(B(0, 0, 13, 16, 16, 16), f)] };
    case 'trapdoor': return { boxes: [h === 2 ? turn(B(0, 0, 0, 16, 16, 3), f) : h ? B(0, 13, 0, 16, 16, 16) : B(0, 0, 0, 16, 3, 16)] };
    case 'lantern': { const o = h ? 1 : 0; return { boxes: [B(5, o, 5, 11, o + 7, 11), B(5, o, 5, 11, o + 1, 11, d.top), B(4.8, o + 6.4, 4.8, 11.2, o + 7.2, 11.2, d.top), B(6, o + 7, 6, 10, o + 9, 10, d.top), ...(h ? [B(7.4, o + 9, 7.4, 8.6, 16, 8.6, d.top)] : [])] }; }
    case 'torch': return { boxes: [B(7, 0, 7, 9, 8, 9), B(7, 8, 7, 9, 10, 9, d.top)] };
    case 'chain': return { boxes: [B(7.2, 0, 7.2, 8.8, 16, 8.8), B(6.2, 2, 7.6, 9.8, 5, 8.4), B(7.6, 7, 6.2, 8.4, 10, 9.8), B(6.2, 12, 7.6, 9.8, 15, 8.4)] };
    case 'rod': return { boxes: h ? [B(7, 1, 7, 9, 16, 9), B(6, 15, 6, 10, 16, 10, 'iron')] : [B(7, 0, 7, 9, 16, 9), B(6, 0, 6, 10, c.b === 'end_rod' ? 1 : 0.5, 10)] };
    case 'carpet': return { boxes: [B(0, 0, 0, 16, 1, 16)] };
    case 'bed': {
      const head = h === 1, parts: Box[] = [B(0, 3, 0, 16, 9, 16)];
      // Drawn with the head end pointing north.
      const p: Box[] = head ? [B(1, 9, 1, 15, 10.5, 7, 'white_wool'), B(0, 0, 0, 3, 3, 3, 'oak_planks'), B(13, 0, 0, 16, 3, 3, 'oak_planks')] : [B(0, 0, 13, 3, 3, 16, 'oak_planks'), B(13, 0, 13, 16, 3, 16, 'oak_planks')];
      return { boxes: [...parts, ...p.map((b) => turn(b, opp(f)))] };
    }
    case 'chest': return { boxes: [{ ...B(1, 0, 1, 15, 14, 15), front: f }] };
    case 'pot': return { boxes: [B(5, 0, 5, 11, 6, 11)], cross: d.top };
    case 'plant': return { boxes: [], cross: d.side };
    case 'ladder': case 'vine': return { boxes: [turn(B(0, 0, 0, 16, 16, 0.8), f)] };
    case 'sign': return { boxes: [turn(B(0, 4, 0, 16, 12, 2), f)] };
    case 'banner': return { boxes: [turn(B(1, 0, 0.5, 15, 16, 1.5), f), turn(B(0, 15, 0, 16, 16, 2, 'stick'), f)] };
    case 'campfire': return { boxes: [B(1, 0, 0, 5, 4, 16), B(11, 0, 0, 15, 4, 16), B(0, 3, 1, 16, 7, 5), B(0, 3, 11, 16, 7, 15), B(4, 1, 4, 12, 3, 12, 'magma_block'), B(5, 3, 5, 11, 11, 11, d.top), B(6.5, 11, 6.5, 9.5, 15, 9.5, d.top)] };
    case 'cauldron': return { boxes: [B(0, 3, 0, 2, 16, 16), B(14, 3, 0, 16, 16, 16), B(2, 3, 0, 14, 16, 2), B(2, 3, 14, 14, 16, 16), B(2, 3, 2, 14, 5, 14), B(0, 0, 0, 3, 3, 3), B(13, 0, 0, 16, 3, 3), B(0, 0, 13, 3, 3, 16), B(13, 0, 13, 16, 3, 16), ...(c.b === 'water_cauldron' ? [B(2, 12, 2, 14, 13.5, 14, 'water')] : [])] };
    case 'anvil': return { boxes: [B(2, 0, 2, 14, 4, 14), B(4, 4, 5, 12, 10, 11), ...(f % 2 ? [B(0, 10, 3, 16, 16, 13)] : [B(3, 10, 0, 13, 16, 16)])] };
    case 'bell': return { boxes: [B(5, 4, 5, 11, 12, 11), B(4, 3, 4, 12, 5, 12), B(7, 12, 7, 9, 16, 9, 'stick')] };
    case 'water': return { boxes: [B(0, 0, 0, 16, h === 1 ? 16 : 14, 16)] };
    case 'low': return { boxes: c.b === 'stonecutter' ? [B(0, 0, 0, 16, 9, 16), B(1, 9, 7.5, 15, 15, 8.5, 'ironlight')] : [B(0, 0, 0, 16, 12, 16), B(4, 14, 4, 12, 16, 12, 'book')] };
    case 'lectern': return { boxes: [B(0, 0, 0, 16, 2, 16), B(4, 2, 4, 12, 13, 12), turn(B(0, 13, 1, 16, 16, 15), f), turn(B(2, 16, 3, 14, 17, 13, 'book'), f)] };
    case 'grindstone': return { boxes: [turn(B(2, 0, 6, 4, 10, 10, 'dark_oak_planks'), f), turn(B(12, 0, 6, 14, 10, 10, 'dark_oak_planks'), f), turn(B(4, 4, 2, 12, 16, 14), f)] };
    case 'brewing': return { boxes: [B(1, 0, 1, 15, 2, 15), B(7, 0, 7, 9, 14, 9, 'flame'), B(3, 2, 7, 6, 7, 9, 'clear_glass'), B(10, 2, 4, 12, 7, 6, 'clear_glass'), B(10, 2, 10, 12, 7, 12, 'clear_glass')] };
    case 'candle': return { boxes: [B(7, 0, 7, 9, 6, 9), B(7.5, 6, 7.5, 8.5, 8, 8.5, 'flame')] };
    case 'crystal': return { boxes: [B(6, 0, 6, 10, 12, 10), B(3, 0, 4, 6, 7, 7), B(10, 0, 8, 13, 9, 11), B(5, 0, 11, 8, 6, 14)] };
    case 'path': return { boxes: [B(0, 0, 0, 16, 15, 16)] };
  }
}
