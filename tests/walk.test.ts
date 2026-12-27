import { describe, expect, it } from 'vitest';
import { generateRaw, type Build } from '../src/engine/generate';
import catalog from '../src/data/catalog.json';
import type { BuildMeta } from '../src/engine/catalog';
import type { Cell } from '../src/engine/grid';
import { Walker, still, type Input } from '../src/viewer/walk';
import { walk } from './check-walk';

const c = (x: number, y: number, z: number, b = 'stone', f = 0, h = 0): Cell => ({ x, y, z, b, f, h, step: 0 });
const land = (cells: Cell[]) => new Walker({ cells, min: [-10, -1, -10], max: [10, 9, 10], tour: { start: [0, 0, 5], rooms: [] } } as unknown as Build);
const run = (w: Walker, k: Partial<Input>, s: number) => { for (let i = 0; i < s * 60; i++) w.step(1 / 60, { ...still(), ...k }); };

describe('walking', () => {
  it('stops at a wall two blocks high and at a fence', () => {
    for (const cells of [[c(0, 0, 0), c(0, 1, 0)], [c(-1, 0, 0, 'oak_fence'), c(0, 0, 0, 'oak_fence'), c(1, 0, 0, 'oak_fence')]]) { const w = land(cells); run(w, { ahead: 1 }, 2); expect(w.z).toBeGreaterThan(0.6); expect(w.y).toBe(0); }
  });
  it('steps up one block and down again', () => { const w = land([c(0, 0, 0)]); run(w, { ahead: 1 }, 0.85); expect(w.y).toBe(1); run(w, { ahead: 1 }, 0.6); expect(w.y).toBe(0); });
  it('keeps out of low gaps', () => { const w = land([c(0, 1, 0), c(-1, 1, 0), c(1, 1, 0)]); run(w, { ahead: 1 }, 2); expect(w.z).toBeGreaterThan(1); });
  it('climbs a ladder, holds on, and climbs down', () => {
    const w = land([0, 1, 2, 3].flatMap((y) => [c(0, y, 0), c(0, y, 1, 'ladder', 2)])); run(w, { ahead: 1 }, 0.6);
    run(w, { up: true }, 0.4); const y = w.y; expect(y).toBeGreaterThan(1.5); run(w, {}, 1); expect(w.y).toBe(y); run(w, { down: true }, 1); expect(w.y).toBe(0);
  });
  it('is the same on a slow computer', () => { const w = land([c(0, 0, 0, 'glass_pane'), c(0, 1, 0, 'glass_pane'), c(-1, 0, 0), c(1, 0, 0), c(-1, 1, 0), c(1, 1, 0)]); for (let i = 0; i < 20; i++) w.step(0.25, { ...still(), ahead: 1 }); expect(w.z).toBeGreaterThan(0.5); });

  const all = catalog as unknown as BuildMeta[], some = all.filter((m) => (m.type === 'wonder' && [0, 5].includes(m.v)) || all.indexOf(m) % 48 === 5);
  it.each(some.map((m) => [m.name, m] as const))('reaches the rooms of %s on foot', (_n, m) => {
    const b = generateRaw({ style: m.style, type: m.type, v: m.v, seed: m.seed }), w = new Walker(b), [sx, sy, sz] = b.tour.start, seen = walk(b.shell.g, sx, sy, sz);
    for (const [i, r] of b.tour.rooms.entries()) {
      w.go(i); w.step(1 / 60, still()); expect(w.room, `${r.name}: the spot is in the room`).toBe(i);
      const path: number[][] = []; for (let k = r.at.join(','); k; k = seen.get(k) ?? '') path.unshift(k.split(',').map(Number));
      expect(path[0], `${r.name}: a way in`).toEqual([sx, sy, sz]);
      w.go(-1);
      for (const [x, y, z] of path) {
        let n = 0; for (; n < 240; n++) {
          const dx = x + 0.5 - w.x, dz = z + 0.5 - w.z, d = Math.hypot(dx, dz), h = y - w.y;
          if (d < 0.12 && h < (w.ladder ? 0.3 : 0.95) && h > -1.05) break;
          w.yaw = Math.atan2(dx, -dz); w.step(1 / 60, { ...still(), ahead: d < 0.12 ? 0 : Math.min(1, d * 6), up: w.ladder ? h > 0.3 : h > 1.2, down: !!w.ladder && h < -1 });
        }
        expect(n, `${r.name}: stuck at ${x},${y},${z}, standing at ${[w.x, w.y, w.z].map((v) => v.toFixed(2))}`).toBeLessThan(240);
      }
      expect(w.room).toBe(i);
    }
  });
});
