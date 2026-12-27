import { block } from '../src/engine/blocks';
import { DX, DZ, type Grid } from '../src/engine/grid';

export const THIN = new Set(['carpet', 'plant', 'torch', 'vine', 'sign', 'banner', 'candle', 'ladder', 'door']);
/** A plain walking player: two blocks tall, steps or jumps up one, drops up to three, climbs ladders. */
/** Every place it can reach, each with the place it came from. */
export function walk(g: Grid, sx: number, sy: number, sz: number) {
  const open = (x: number, y: number, z: number) => { if (y < 0) return false; const c = g.get(x, y, z); return !c || THIN.has(block(c.b).shape); };
  const ladder = (x: number, y: number, z: number) => g.get(x, y, z)?.b === 'ladder';
  const floor = (x: number, y: number, z: number) => y === 0 ? g.get(x, -1, z)?.b !== 'water' : !open(x, y - 1, z) && !['fence', 'wall', 'pane'].includes(block(g.get(x, y - 1, z)!.b).shape);
  const fits = (x: number, y: number, z: number) => open(x, y, z) && open(x, y + 1, z);
  const seen = new Map<string, string>(), q: [number, number, number][] = [[sx, sy, sz]];
  let from = ''; const go = (x: number, y: number, z: number) => { const k = `${x},${y},${z}`; if (!seen.has(k) && Math.abs(x) < 90 && Math.abs(z) < 90) { seen.set(k, from); q.push([x, y, z]); } };
  seen.set(`${sx},${sy},${sz}`, '');
  for (let n = 0; n < q.length;) {
    const [x, y, z] = q[n++]; from = `${x},${y},${z}`;
    if (ladder(x, y, z) && open(x, y + 2, z) && open(x, y + 1, z)) go(x, y + 1, z);
    if (ladder(x, y - 1, z)) go(x, y - 1, z);
    for (let f = 0; f < 4; f++) {
      const X = x + DX[f], Z = z + DZ[f];
      if (fits(X, y, Z) && (floor(X, y, Z) || ladder(X, y, Z) || ladder(X, y - 1, Z))) go(X, y, Z);
      else if (fits(X, y, Z)) { for (let d = 1; d <= 3; d++) { if (!open(X, y - d, Z)) break; if (floor(X, y - d, Z)) { go(X, y - d, Z); break; } } }
      else if (fits(X, y + 1, Z) && floor(X, y + 1, Z) && open(x, y + 2, z)) go(X, y + 1, Z);
    }
  }
  return seen;
}
