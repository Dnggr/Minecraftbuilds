import { describe, expect, it } from 'vitest';
import { CATALOG } from '../src/engine/catalog';
import { BLOCKS, block } from '../src/engine/blocks';
import { generate } from '../src/engine/generate';
import { SWAPS, effort, swapOf, thrifty, tripOf } from '../src/engine/survival';
import { parse } from '../src/store';

const some = CATALOG.filter((m, i) => (m.type === 'wonder' && m.v === 12) || i % 60 === 7);
describe('survival', () => {
  it('knows where blocks come from', () => { for (const [id, t] of [['oak_planks', 'overworld'], ['white_concrete', 'overworld'], ['gold_block', 'overworld'], ['smooth_quartz_stairs', 'nether'], ['polished_blackstone', 'nether'], ['observer', 'nether'], ['purpur_block', 'end'], ['end_rod', 'end'], ['ender_chest', 'nether']] as const) expect(tripOf(id), id).toBe(t); });
  it('uses nothing that only creative mode or commands can give', () => { const never = /^(bedrock|barrier|light$|structure_|jigsaw|.*command_block|spawner|trial_spawner|vault|budding_amethyst|reinforced_deepslate|petrified_oak_slab|infested_|end_portal|nether_portal|end_gateway|frosted_ice|player_head|suspicious_|chorus_plant|test_)/; expect(Object.keys(BLOCKS).filter((id) => never.test(id))).toEqual([]); });
  it('swaps only for blocks that are just as solid and bright', () => { expect(SWAPS.length).toBeGreaterThan(25); for (const [a, b] of SWAPS) { expect(block(b).shape, `${a} to ${b}`).toBe(block(a).shape); expect(block(b).solid, `${a} to ${b}`).toBe(block(a).solid); expect(block(b).light ?? 0, `${a} to ${b}`).toBeGreaterThanOrEqual(block(a).light ?? 0); expect(swapOf(b), b).toBeUndefined(); } });
  it.each(some.map((m) => [m.name, m] as const))('makes a cheap %s with the same shape', (_n, m) => {
    const b = generate({ style: m.style, type: m.type, v: m.v, seed: m.seed }), c = thrifty(b), sum = (l: [string, number][]) => l.reduce((a, q) => a + q[1], 0);
    expect(c.cells.length).toBe(b.cells.length); expect(sum(c.materials)).toBe(sum(b.materials)); expect(c.materials.some(([id]) => swapOf(id))).toBe(false);
    for (const [i, s] of c.steps.entries()) { expect(sum(s.needs)).toBe(sum(b.steps[i].needs)); expect(new Set(s.needs.map((q) => q[0])).size).toBe(s.needs.length); if (b.steps[i].needs.some(([id]) => swapOf(id))) expect(s.tip).toContain('Cheap version'); }
    expect(effort(c).costly).toBe(0); expect(effort(b).hours).toBeCloseTo(m.blocks / 3600); expect(b.cells.some((q) => swapOf(q.b))).toBe(effort(b).costly > 0);
  });
  it('remembers the choice', () => { expect(parse('{"cheap":true}').cheap).toBe(true); expect(parse('{"cheap":"yes"}').cheap).toBe(false); });
});
