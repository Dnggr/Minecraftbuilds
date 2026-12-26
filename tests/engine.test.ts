import { describe, expect, it } from 'vitest';
import { block } from '../src/engine/blocks';
import { CATALOG, FEATURED, findBuild } from '../src/engine/catalog';
import { cost, generateRaw } from '../src/engine/generate';
import { Grid } from '../src/engine/grid';

describe('catalog', () => {
  it('has more than 500 builds with unique addresses and names', () => {
    expect(CATALOG.length).toBeGreaterThanOrEqual(500);
    expect(new Set(CATALOG.map((m) => m.slug)).size).toBe(CATALOG.length);
    expect(new Set(CATALOG.map((m) => `${m.style} ${m.name}`)).size).toBe(CATALOG.length);
  });
  it('covers every level and size, and one featured build per style', () => {
    for (const l of [0, 1, 2, 3]) { expect(CATALOG.some((m) => m.level === l)).toBe(true); expect(CATALOG.some((m) => m.size === l)).toBe(true); }
    expect(new Set(FEATURED.map((m) => m.style)).size).toBe(12);
  });
  it('returns nothing for an unknown address', () => expect(findBuild('no-such-build')).toBeUndefined());
});
describe('engine', () => {
  it('refuses a block that is not in the game', () => {
    expect(() => block('white_concrete_stairs')).toThrow(/Unknown block/);
    expect(() => new Grid().set(0, 0, 0, 'marble')).toThrow();
  });
  it('gives a replaced block to the later step', () => {
    const g = new Grid(); g.set(0, 0, 0, 'stone'); g.step = 3; g.set(0, 0, 0, 'glass');
    expect(g.get(0, 0, 0)).toMatchObject({ b: 'glass', step: 3 }); expect(g.cells.size).toBe(1);
  });
  it('charges once for doors and beds', () => {
    const c = { x: 0, y: 0, z: 0, f: 0, step: 0 };
    expect(cost({ ...c, b: 'oak_door', h: 0 }) + cost({ ...c, b: 'oak_door', h: 1 })).toBe(1);
    expect(cost({ ...c, b: 'oak_slab', h: 1 })).toBe(1);
  });
  it('builds the same thing twice', () => {
    const id = { style: 'gothic', type: 'manor' as const, v: 1, seed: 42 }, a = generateRaw(id), b = generateRaw(id);
    expect(a.cells).toEqual(b.cells); expect(a.steps).toEqual(b.steps);
  });
});
