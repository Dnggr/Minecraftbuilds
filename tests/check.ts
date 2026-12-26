import { describe, expect, it } from 'vitest';
import { block } from '../src/engine/blocks';
import { CATALOG } from '../src/engine/catalog';
import { generateRaw, placeable } from '../src/engine/generate';
import { DX, DZ, Grid, type Cell } from '../src/engine/grid';
import { lightMap } from '../src/engine/interior';
import { PHASES, ux, uz } from '../src/engine/shell';
import { THIN, walk } from './check-walk';

export function checkStyles(styles: string[]) {
  describe.each(styles)('%s', (style) => {
    const metas = CATALOG.filter((m) => m.style === style);
    it('has builds', () => expect(metas.length).toBe(48));
    it.each(metas.map((m) => [m.slug, m] as const))('%s', (_n, m) => {
      const b = generateRaw({ style: m.style, type: m.type, v: m.v, seed: m.seed }), s = b.shell;
      const problems: string[] = [];
      const bad = (what: string, c: Cell) => { if (problems.length < 6) problems.push(`${what}: ${c.b} at ${c.x},${c.y},${c.z}`); };
      if (b.dropped.length) problems.push(`${b.dropped.length} blocks have nothing to attach to`);
      // The outside must be finishable before the inside starts. Only lintels over inner castle doorways may wait.
      if (b.late.length > 32) problems.push(`${b.late.length} outside blocks wait for an inside step`);
      // The catalog matches what the page will generate.
      expect([b.size.w, b.size.h, b.size.d, b.steps.length]).toEqual([m.w, m.h, m.d, m.steps]);
      expect(b.materials.reduce((n, q) => n + q[1], 0)).toBe(m.blocks);
      // Exterior first, then interior.
      const ph = b.steps.map((q) => PHASES.indexOf(q.phase));
      expect(ph).toEqual([...ph].sort((x, y) => x - y));
      for (const p of PHASES) if (p !== 'floors' && p !== 'rooms') expect(b.steps.some((q) => q.phase === p), `${p} step`).toBe(true);
      expect(b.steps.every((q) => q.to > q.from && q.text.length > 30 && !/undefined|NaN/.test(q.title + q.text))).toBe(true);
      // Every block can be placed at the moment the guide asks for it.
      const g = new Grid();
      for (const c of b.cells) { if (!placeable(g, c, b.ground)) bad('cannot be placed yet', c); g.cells.set((c.y + 8) * 65536 + (c.z + 128) * 256 + c.x + 128, c); }
      for (const c of b.cells) {
        const d = block(c.b), up = g.get(c.x, c.y + 1, c.z), under = g.get(c.x, c.y - 1, c.z);
        if (d.shape === 'door' && c.h === 0 && up?.b !== c.b) bad('door without a top', c);
        if (d.shape === 'bed' && c.h === 0) { const o = g.get(c.x + DX[c.f], c.y, c.z + DZ[c.f]); if (o?.b !== c.b || o.h !== 1) bad('half a bed', c); }
        if (d.shape === 'lantern' && c.h === 1 && up && (up.b.endsWith('slab') || up.b.endsWith('stairs')) && up.h === 1) bad('hangs from a gap', c);
        if (d.shape === 'lantern' && c.h === 0 && under && ['carpet', 'plant', 'lantern'].includes(block(under.b).shape)) bad('stands on nothing solid', c);
        if (c.b === 'water') for (let f = 0; f < 4; f++) { const o = g.get(c.x + DX[f], c.y, c.z + DZ[f]); if (c.y >= 0 && (!o || (o.b !== 'water' && !block(o.b).solid))) bad('water runs out', c); }
      }
      // Walk in from the path and reach every room on every floor.
      const { door } = s, seen = walk(g, door.x, 0, door.z + s.raise + 4);
      const lv = lightMap(s);
      for (const r of b.rooms) {
        const cells = [...r.cells], free = cells.filter((c) => { const at = g.get(ux(c), r.y, uz(c)), hd = g.get(ux(c), r.y + 1, uz(c)); return (!at || THIN.has(block(at.b).shape)) && (!hd || THIN.has(block(hd.b).shape)) && g.has(ux(c), r.y - 1, uz(c)); });
        const got = free.filter((c) => seen.has(`${ux(c)},${r.y},${uz(c)}`)).length;
        const nm = `${r.v.label} floor ${r.k + 1} (${r.kind})`;
        if (!free.length || got / free.length < 0.8) problems.push(`${nm}: only ${got} of ${free.length} floor blocks reachable`);
        const dark = free.filter((c) => lv(ux(c), r.y, uz(c)) < 1).length;
        if (dark) problems.push(`${nm}: ${dark} dark floor blocks`);
        const things = new Set(b.cells.filter((c) => c.y === r.y && r.cells.has((c.z + 128) * 256 + c.x + 128) && b.steps[c.step].phase === 'furniture').map((c) => c.b));
        if (things.size < 2) problems.push(`${nm}: only ${things.size} kinds of furniture`);
      }
      if (problems.length) throw new Error(problems.join('\n'));
    });
  });
}
