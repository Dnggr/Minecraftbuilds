import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { allBlocks } from '../src/engine/blocks';
import { CATALOG } from '../src/engine/catalog';
import { generate } from '../src/engine/generate';
import type { Cell } from '../src/engine/grid';
import { grid, nameOf, pack, schematic } from '../src/engine/schematic';
import { stateOf, wallOf } from '../src/engine/states';
import { badState } from './problems';

/** A small reader for the game's file format, written apart from the writer. */
function read(b: Uint8Array): any {
  const v = new DataView(b.buffer, b.byteOffset); let p = 0;
  const str = () => { const n = v.getUint16(p); p += 2; const s = new TextDecoder().decode(b.subarray(p, p + n)); p += n; return s; }, len = () => { const n = v.getInt32(p); p += 4; return n; };
  const val = (t: number): any => {
    if (t === 1) return v.getInt8(p++); if (t === 2) { p += 2; return v.getInt16(p - 2); } if (t === 3) return len(); if (t === 4) { p += 8; return v.getBigInt64(p - 8); }
    if (t === 7) { const n = len(); p += n; return b.subarray(p - n, p); } if (t === 8) return str();
    if (t === 9) { const q = v.getUint8(p++), n = len(); return Array.from({ length: n }, () => val(q)); }
    if (t === 10) { const o: any = {}; for (;;) { const q = v.getUint8(p++); if (!q) return o; const k = str(); o[k] = val(q); } }
    if (t === 11) return Array.from({ length: len() }, len); if (t === 12) return Array.from({ length: len() }, () => { p += 8; return v.getBigUint64(p - 8); });
    throw new Error(`tag ${t}`);
  };
  expect(v.getUint8(p++)).toBe(10); str(); const o = val(10); expect(p).toBe(b.length); return o;
}
const pick = ['medieval-dragonfall-keep', 'cyberpunk-neon-wheel', CATALOG[0].slug, CATALOG[250].slug].map((s) => CATALOG.find((m) => m.slug === s)!);
const at = (list: Partial<Cell>[]) => { const m = new Map(list.map((c) => [`${c.x},${c.y},${c.z}`, { f: 0, h: 0, step: 0, ...c } as Cell])); return (x: number, y: number, z: number) => m.get(`${x},${y},${z}`); };

describe('files for the game', () => {
  it.each(pick.map((m) => [m.slug, m] as const))('%s comes back whole from both files', (_n, m) => {
    const b = generate(m), g = grid(b), names = Array.from(g.at, (n) => nameOf(g.palette[n]));
    expect(names.filter((n) => n !== 'minecraft:air').length).toBe(b.cells.length);
    const s = read(schematic(b, m.name, 'schem', 0)), pal: string[] = []; for (const k in s.Palette) pal[s.Palette[k]] = k;
    const back: string[] = []; for (let i = 0; i < s.BlockData.length;) { let n = 0, q = 0, c; do { c = s.BlockData[i++]; n |= (c & 127) << q; q += 7; } while (c & 128); back.push(pal[n]); }
    expect([s.Width, s.Height, s.Length]).toEqual([g.w, g.h, g.d]); expect(back).toEqual(names);
    const l = read(schematic(b, m.name, 'litematic', 0)), r = l.Regions[m.name], bits = Math.max(2, Math.ceil(Math.log2(r.BlockStatePalette.length)));
    const all = r.BlockStates as bigint[], one = (i: number) => { let n = 0; for (let q = 0; q < bits; q++) { const p = i * bits + q; if ((all[Math.floor(p / 64)] >> BigInt(p % 64)) & 1n) n |= 1 << q; } return n; };
    const lit = names.map((_, i) => { const q = r.BlockStatePalette[one(i)]; return nameOf([q.Name.slice(10), q.Properties ?? {}]); });
    expect(lit).toEqual(names); expect(l.Metadata.TotalBlocks).toBe(b.cells.length);
  });
  it('is zipped the way the game expects', async () => { const raw = schematic(generate(pick[2]), 'x', 'schem', 0), z = new Uint8Array(await (await pack(raw)).arrayBuffer()); expect(new Uint8Array(gunzipSync(z))).toEqual(raw); });
  it('knows a real state for every block, facing and half', () => {
    const wrong: string[] = []; for (const d of allBlocks()) for (let f = 0; f < 4; f++) for (let h = 0; h < 3; h++) { const e = badState(...stateOf({ x: 0, y: 0, z: 0, b: d.id, f, h, step: 0 }, () => undefined)); if (e) wrong.push(e); }
    expect([...new Set(wrong)]).toEqual([]);
  });
  it('bends stairs at corners', () => {
    // North side of a roof meets its east side: the corner stair turns outward.
    const g = at([{ x: 0, y: 0, z: 0, b: 'oak_stairs', f: 2 }, { x: 0, y: 0, z: 1, b: 'oak_stairs', f: 3 }]);
    expect(stateOf(g(0, 0, 0)!, g)[1].shape).toBe('outer_right');
    const i = at([{ x: 0, y: 0, z: 0, b: 'oak_stairs', f: 2 }, { x: 0, y: 0, z: -1, b: 'oak_stairs', f: 1 }]);
    expect(stateOf(i(0, 0, 0)!, i)[1].shape).toBe('inner_left');
  });
  it('joins fences, walls and panes like the game', () => {
    const g = at([{ x: 0, y: 0, z: 0, b: 'oak_fence' }, { x: 1, y: 0, z: 0, b: 'cobblestone_wall' }, { x: -1, y: 0, z: 0, b: 'stone' }, { x: 0, y: 0, z: 1, b: 'oak_leaves' }, { x: 0, y: 0, z: -1, b: 'spruce_fence' }]);
    expect(stateOf(g(0, 0, 0)!, g)[1]).toMatchObject({ north: 'true', east: 'false', south: 'false', west: 'true' });
    const w = at([-1, 0, 1].map((x) => ({ x, y: 0, z: 0, b: 'cobblestone_wall' }))); expect(wallOf(w(0, 0, 0)!, w)).toEqual({ arms: ['none', 'low', 'none', 'low'], post: false });
    const u = at([...[-1, 0, 1].map((x) => ({ x, y: 0, z: 0, b: 'cobblestone_wall' })), { x: 0, y: 1, z: 0, b: 'lantern' }]); expect(wallOf(u(0, 0, 0)!, u).post).toBe(true);
  });
  it('hangs double doors from their outer sides', () => {
    const g = at([0, 1].flatMap((x) => [0, 1].map((h) => ({ x, y: h, z: 0, b: 'oak_door', f: 2, h })))), s = (x: number) => stateOf(g(x, 0, 0)!, g)[1];
    expect(s(0)).toMatchObject({ facing: 'north', hinge: 'left' }); expect(s(1)).toMatchObject({ facing: 'north', hinge: 'right' });
  });
});
