import { describe, expect, it } from 'vitest';
import { CATALOG } from '../src/engine/catalog';
import { generateRaw, itemName } from '../src/engine/generate';
import { wondersOf } from '../src/engine/wonders';
import { PHASES } from '../src/engine/shell';
import { problemsOf } from './problems';

export function checkStyles(styles: string[]) {
  describe.each(styles)('%s', (style) => {
    const metas = CATALOG.filter((m) => m.style === style);
    const shapes = new Map<string, Set<string>>();
    it('has builds', () => expect(metas.length).toBe(48 + wondersOf(style).length));
    it.each(metas.map((m) => [m.slug, m] as const))('%s', (_n, m) => {
      const b = generateRaw({ style: m.style, type: m.type, v: m.v, seed: m.seed }), s = b.shell;
      const problems = problemsOf(b, m.type === 'wonder');
      shapes.set(m.slug, new Set(b.cells.filter((c) => c.y >= 0).map((c) => `${c.x - s.door.x},${c.y},${c.z - s.door.z},${c.b}`)));
      // The catalog matches what the page will generate.
      expect([b.size.w, b.size.h, b.size.d, b.steps.length]).toEqual([m.w, m.h, m.d, m.steps]);
      expect(b.materials.reduce((n, q) => n + q[1], 0)).toBe(m.blocks);
      expect(b.materials.every(([id]) => itemName(id))).toBe(true);
      // Exterior first, then interior.
      const ph = b.steps.map((q) => PHASES.indexOf(q.phase));
      expect(ph).toEqual([...ph].sort((x, y) => x - y));
      for (const p of PHASES) if (p !== 'floors' && p !== 'rooms') expect(b.steps.some((q) => q.phase === p), `${p} step`).toBe(true);
      expect(b.steps.every((q) => q.to > q.from && q.text.length > 30 && !/undefined|NaN/.test(q.title + q.text))).toBe(true);
      if (problems.length) throw new Error(problems.join('\n'));
    });
    it('has no near copies', () => {
      const l = [...shapes], close: string[] = [];
      for (let i = 0; i < l.length; i++) for (let j = 0; j < i; j++) { let n = 0; for (const k of l[i][1]) if (l[j][1].has(k)) n++; if (n / (l[i][1].size + l[j][1].size - n) > 0.8) close.push(`${l[i][0]} and ${l[j][0]}`); }
      expect(close).toEqual([]);
    });
  });
}
