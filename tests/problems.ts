import { readFileSync } from 'node:fs';
import { FALLS, GRAIN, allBlocks, block } from '../src/engine/blocks';
import { generateRaw, itemName, placeable } from '../src/engine/generate';
import { DX, DZ, Grid, type Cell } from '../src/engine/grid';
import { lightMap } from '../src/engine/interior';
import { ux, uz } from '../src/engine/shell';
import { stateOf } from '../src/engine/states';
import { THIN, walk } from './check-walk';

// Block names an instruction can mention, longest first, all in the singular.
const one = (t: string) => ` ${t.toLowerCase().replace(/[^a-z ]/g, ' ').replace(/blocks of /g, 'block of ').replace(/\b(\w+?)s\b/g, (w, a) => (/(ss|us)$/.test(w) ? w : a))} `;
const NAMES = [...new Set(allBlocks().map((b) => one(b.name)))].sort((a, b) => b.length - a.length);
// Words that also mean something else, or part of a two-word item.
const LOOSE = new Set(['ladder', 'chest', 'carpet', 'glass', 'stone', 'cauldron'].map((w) => ` ${w} `));
/** Blocks a step tells you to use but does not ask you to bring. */
function untrue(text: string, needs: [string, number][]) {
  const have = new Set(needs.map(([id]) => one(itemName(id)))), wrong: string[] = [];
  let t = one(text);
  for (const n of NAMES) if (t.includes(n)) { t = t.split(n).join(' # '); if (!have.has(n) && !LOOSE.has(n)) wrong.push(n.trim()); }
  return wrong;
}

/** Every property the game knows for each block, and the values it takes. */
const GAME = JSON.parse(readFileSync(new URL('./block-states.json', import.meta.url), 'utf8')) as { sets: Record<string, string[]>[]; blocks: Record<string, number> };
export function badState(id: string, props: Record<string, string>): string {
  const set = GAME.sets[GAME.blocks[id]]; if (!set) return `${id} is not in the game`;
  for (const k in props) if (!set[k]?.includes(props[k])) return `${id} has no ${k}=${props[k]}`;
  for (const k in set) if (!(k in props)) return `${id} needs ${k}`;
  return '';
}

/** Everything that would stop a person from building this in the game, in plain words. */
export function problemsOf(b: ReturnType<typeof generateRaw>, wonder = false): string[] {
  const s = b.shell, problems: string[] = [];
  const bad = (what: string, c: Cell) => { if (problems.length < 6) problems.push(`${what}: ${c.b} at ${c.x},${c.y},${c.z} in "${b.steps[c.step].title}"`); };
  if (b.dropped.length) problems.push(`${b.dropped.length} blocks have nothing to attach to`);
  // The outside must be finishable before the inside starts, and every step by itself. Only a few roof ornaments may wait.
  if (b.moved.length > 16) problems.push(`${b.moved.length} blocks wait for a later step, such as ${b.moved[0].join(' -> ')}`);
  for (const q of b.steps) for (const w of untrue(q.text, q.needs)) problems.push(`"${q.title}" names ${w} but does not list it`);
  if (b.late.length) problems.push(`${b.late.length} outside blocks wait for an inside step`);
  // Every block can be placed at the moment the guide asks for it.
  const g = new Grid();
  for (const c of b.cells) { if (!placeable(g, c, b.ground)) bad('cannot be placed yet', c); g.cells.set((c.y + 8) * 65536 + (c.z + 128) * 256 + c.x + 128, c); }
  // A covered doorway or tunnel on the ground of a wonder has a floor, not bare grass.
  if (wonder) {
    // Two rooms never share a square, or both would be furnished in the same place.
    b.rooms.forEach((r, i) => b.rooms.slice(0, i).forEach((q) => { if (q.y === r.y && [...r.cells].some((c) => q.cells.has(c))) problems.push(`the ${r.name} and the ${q.name} share a floor`); }));
    let bare = 0;
    for (let x = -100; x <= 100; x++) for (let z = -100; z <= 100; z++) {
      const k = (z + 128) * 256 + x + 128; if (!s.air.has(k) || !s.air.has(65536 + k) || g.has(x, -1, z) || g.has(x, 0, z)) continue;
      for (let y = 4; y < 14; y++) if (g.has(x, y, z)) { bare++; break; }
    }
    if (bare > 9) problems.push(`${bare} spots in covered doorways have no floor`);
  }
  for (const c of b.cells) {
    const d = block(c.b), up = g.get(c.x, c.y + 1, c.z), under = g.get(c.x, c.y - 1, c.z);
    if (FALLS.has(c.b) && c.y > 0 && !under) bad('falls down', c);
    if ((c.b === 'chest' || c.b === 'dirt_path') && up && block(up.b).solid) bad('is covered by a full block', c);
    if (GRAIN.test(c.b) && c.f > 2) bad('lies in no direction the game knows', c);
    const st = badState(...stateOf(c, (x, y, z) => g.get(x, y, z))); if (st) bad(st, c);
    if (d.shape === 'door' && c.h === 0 && up?.b !== c.b) bad('door without a top', c);
    if (d.shape === 'bed' && c.h === 0) { const o = g.get(c.x + DX[c.f], c.y, c.z + DZ[c.f]); if (o?.b !== c.b || o.h !== 1) bad('half a bed', c); }
    if (d.shape === 'lantern' && c.h === 1 && up && (up.b.endsWith('slab') || up.b.endsWith('stairs')) && up.h === 1) bad('hangs from a gap', c);
    if (d.shape === 'lantern' && c.h === 0 && under && ['carpet', 'plant', 'lantern'].includes(block(under.b).shape)) bad('stands on nothing solid', c);
    if ((c.b === 'water' || c.b === 'lava') && c.h === 0) for (let f = 0; f < 4; f++) { const o = g.get(c.x + DX[f], c.y, c.z + DZ[f]); if (c.y >= 0 && (!o || (o.b !== c.b && !block(o.b).solid && block(o.b).shape !== 'glass'))) bad('water runs out', c); }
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
    // Upstairs, nobody may fall through a gap in front of a doorway. The shaft of a spiral stair is the one exception.
    if (r.y > 0) {
      const gaps = new Set<string>(), stair = (x: number, z: number) => { for (let a = -2; a <= 2; a++) for (let e = -2; e <= 2; e++) for (let y = r.y - 3; y <= r.y; y++) if (g.get(x + a, y, z + e)?.b.endsWith('_stairs')) return true; return false; };
      for (const c of cells) for (let f = 0; f < 4; f++) { const x = ux(c) + DX[f], z = uz(c) + DZ[f]; if (![1, 0, -1, -2, -3].some((k) => g.has(x, r.y + k, z)) && !stair(x, z)) gaps.add(`${x},${r.y},${z}`); }
      if (gaps.size) problems.push(`${nm}: no floor at ${gaps.size} places, such as ${[...gaps][0]}`);
    }
    const things = new Set(b.cells.filter((c) => c.y === r.y && r.cells.has((c.z + 128) * 256 + c.x + 128) && b.steps[c.step].phase === 'furniture').map((c) => c.b));
    if (things.size < 2) problems.push(`${nm}: only ${things.size} kinds of furniture`);
  }
  return problems;
}
