import { FALLS, block, hasBlock } from './blocks';
import { DX, DZ, Grid, Rng, key, opp, type Cell, least, most } from './grid';
import { exterior } from './exterior';
import { ROOM_NAME, passable, interior, type Room } from './interior';
import { makePlan } from './plans';
import { buildWonder } from './wonders';
import { PHASES, Shell, ux, uz, type Phase, type StepInfo } from './shell';
import { styleById, type TypeId } from './styles';

export interface BuildId { style: string; type: TypeId; v: number; seed: number }
export interface Step extends StepInfo { from: number; to: number; needs: [string, number][] }
export interface Stop { name: string; y: number; top: number; /** Floor squares, as z * 256 + x with 128 added to both. */ cells: number[]; at: [number, number, number] }
export interface Tour { start: [number, number, number]; rooms: Stop[] }
export interface Build { /** Ready-made 3D faces, when a worker prepared the build. */ faces?: import('../viewer/faces').Faces; id: BuildId; cells: Cell[]; steps: Step[]; materials: [string, number][]; size: { w: number; h: number; d: number }; ground: string; min: [number, number, number]; max: [number, number, number]; core: [number, number, number, number]; /** Backdrop, where it is not the style's own. */ sky?: string; dusk?: boolean; turn?: number; rise?: number; /** For walking through it: where the path begins, and every room with a clear spot to stand. */ tour: Tour }

/** How many items a cell costs. Two-part blocks are paid for once, and water or lava that falls (half 1) comes out of the bucket above it. */
export const cost = (c: Cell) => (['door', 'bed', 'water'].includes(block(c.b).shape) && c.h === 1 ? 0 : 1);
export const itemId = (id: string) => (id === 'wall_torch' ? 'torch' : id === 'dirt_path' || id === 'farmland' ? 'dirt' : id.replace(/_wall_(banner|sign)$/, '_$1'));

/** The block that stands for an item in a list: a sign you carry is drawn as the sign on the wall. */
export const itemBlock = (id: string) => (hasBlock(id) ? id : id.replace(/_(sign|banner)$/, '_wall_$1'));
export const itemName = (id: string) => block(itemBlock(id)).name.replace(/ wall (sign|banner)$/, ' $1');

/** Candles, torches and standing lanterns need the middle of the face below them, which low slabs and stairs do not have. */
const carries = (c: Cell | undefined) => { if (!c) return false; const { shape } = block(c.b); return ['cube', 'glass', 'fence', 'wall'].includes(shape) || ((shape === 'slab' || shape === 'stairs') && c.h === 1); };
const SOIL = new Set(['grass_block', 'dirt', 'coarse_dirt', 'podzol', 'moss_block', 'mud', 'farmland']);
/** Could a player place this right now, given what already stands? */
export function placeable(g: { get: Grid['get'] }, c: Cell, ground: string): boolean {
  const { x, y, z } = c, d = block(c.b), at = (a: number, b: number, e: number) => g.get(a, b, e);
  const floor = (yy: number) => yy === -1;
  if (FALLS.has(c.b)) return y <= 0 || !!at(x, y - 1, z);
  if (d.shape === 'door' && c.h === 1) return at(x, y - 1, z)?.b === c.b;
  if (d.shape === 'candle' || d.shape === 'torch' && d.needs === 'below' || d.shape === 'lantern' && c.h === 0) return floor(y - 1) || carries(at(x, y - 1, z));
  if (d.needs === 'below') return floor(y - 1) || !!at(x, y - 1, z);
  if (d.needs === 'dirt') { const b = at(x, y - 1, z)?.b ?? (floor(y - 1) ? ground : ''); return SOIL.has(b) || (c.b === 'bamboo' && b === 'bamboo'); }
  if (d.needs === 'behind') { const b = at(x - DX[c.f], y, z - DZ[c.f]); return !!b && (block(b.b).solid || d.shape !== 'ladder'); }
  if (d.needs === 'hang') return c.h === 1 ? !!at(x, y + 1, z) : floor(y - 1) || !!at(x, y - 1, z);
  return y <= 0 || [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].some(([a, b, e]) => !!at(x + a, y + b, z + e));
}

export interface Raw { shell: Shell; rooms: Room[]; dropped: Cell[]; /** Outside blocks that had to wait for an inside step before anything held them up. */ late: Cell[]; /** Blocks that waited for a later step: the title of the step that asked for them, then of the one that placed them. */ moved: [string, string][] }
function house(id: BuildId) {
  const style = styleById(id.style), r = new Rng(id.seed), s = new Shell(style, makePlan(style, id.type, id.v, r), id.v, r, id.type);
  s.foundation(); s.walls(); s.roofs(); exterior(s);
  const rooms = interior(s);
  s.footings();
  return { s, rooms };
}
function tourOf(s: Shell, rooms: Room[]): Tour {
  const open = (x: number, y: number, z: number) => passable(s.g.get(x, y, z)?.b), free = (x: number, y: number, z: number) => open(x, y, z) && open(x, y + 1, z) && !open(x, y - 1, z);
  return { start: [s.door.x, 0, s.door.z + s.raise + 4], rooms: rooms.map((r) => {
    const cells = [...r.cells], n = cells.length || 1, mx = cells.reduce((a, c) => a + (c & 255) - 128, 0) / n, mz = cells.reduce((a, c) => a + (c >> 8) - 128, 0) / n;
    // The clearest square near the middle: every blocked neighbour counts as a few steps away.
    let at: [number, number, number] = [Math.round(mx), r.y, Math.round(mz)], best = 1e9;
    for (const c of cells) { const x = (c & 255) - 128, z = (c >> 8) - 128; if (!free(x, r.y, z)) continue; let d = Math.hypot(x - mx, z - mz); for (let i = -1; i <= 1; i++) for (let k = -1; k <= 1; k++) if (!free(x + i, r.y, z + k)) d += 4; if (d < best) { best = d; at = [x, r.y, z]; } }
    return { name: r.name ?? ROOM_NAME[r.kind], y: r.y, top: r.ceil ?? r.y + 5, cells, at };
  }) };
}
export function generateRaw(id: BuildId): Build & Raw {
  const wonder = id.type === 'wonder' ? buildWonder(id.style, id.v, new Rng(id.seed)) : null, { s, rooms } = wonder ?? house(id), ground = s.ground;

  // A chest does not open under a full block, and a path turns back to dirt there.
  for (const c of s.g.cells.values()) if ((c.b === 'chest' || c.b === 'dirt_path') && s.g.has(c.x, c.y + 1, c.z) && block(s.g.get(c.x, c.y + 1, c.z)!.b).solid) c.b = c.b === 'chest' ? 'barrel' : 'dirt';

  // Phases are ordered; steps keep their order inside a phase. (sort is stable)
  const order = s.steps.map((st, i) => ({ st, i })).sort((a, b) => PHASES.indexOf(a.st.phase) - PHASES.indexOf(b.st.phase));
  const rank = new Map(order.map((o, n) => [o.i, n]));
  const buckets: Cell[][] = order.map(() => []);
  for (const c of s.g.cells.values()) { c.step = rank.get(c.step)!; buckets[c.step].push(c); }

  const built = new Grid(), cells: Cell[] = [], steps: Step[] = [], late: Cell[] = [], moved: [string, string][] = [], inside = PHASES.indexOf('floors');
  let carry: Cell[] = [];
  // Some wings have to be roofed before the hall between them, so take the first roof that can be finished now.
  const roofs = order.flatMap((o, n) => (o.st.phase === 'roof' ? [n] : []));
  const stuck = (n: number) => {
    const mine = new Grid(), both = { get: (x: number, y: number, z: number) => built.get(x, y, z) ?? mine.get(x, y, z) };
    for (let todo = buckets[n]; ;) { const rest = todo.filter((c) => { if (!placeable(both, c, ground)) return true; mine.cells.set(key(c.x, c.y, c.z), c); return false; }); if (rest.length === todo.length) return rest.length; todo = rest; }
  };
  for (let i = 0; i < order.length; i++) {
    const n = order[i].st.phase === 'roof' ? roofs.splice(Math.max(0, roofs.findIndex((q) => !stuck(q))), 1)[0] : i, bucket = buckets[n];
    const info = order[n].st, from = cells.length;
    let todo = [...carry, ...sortFor(info.phase, bucket)];
    carry = [];
    for (;;) {
      const later: Cell[] = [];
      for (const c of todo) {
        if (placeable(built, c, ground)) {
          if (PHASES.indexOf(info.phase) >= inside && PHASES.indexOf(order[c.step].st.phase) < inside) late.push(c);
          if (c.step !== n) moved.push([order[c.step].st.title, info.title]);
          c.step = steps.length; built.cells.set(key(c.x, c.y, c.z), c); cells.push(c); }
        else later.push(c);
      }
      if (later.length === todo.length || !later.length) { carry = later; break; }
      todo = later;
    }
    if (cells.length > from) {
      const { say, ...rest } = info, mine = cells.slice(from), ids = new Set(mine.map((c) => c.b));
      steps.push({ ...rest, text: say ? say((id) => ids.has(id)) : info.text, from, to: cells.length, needs: count(mine) });
    }
  }
  const xs = cells.map((c) => c.x), ys = cells.map((c) => c.y), zs = cells.map((c) => c.z);
  const min: [number, number, number] = [least(xs), 0, least(zs)], max: [number, number, number] = [most(xs), most(ys), most(zs)];
  return { id, cells, steps, materials: count(cells), size: { w: max[0] - min[0] + 1, h: max[1] + 1, d: max[2] - min[2] + 1 }, ground, min, max, core: wonder ? [min[0], min[2], max[0], max[2]] : coreOf(s), sky: wonder?.look.sky, dusk: wonder?.look.dusk, turn: wonder?.look.turn, rise: wonder?.look.rise, tour: tourOf(s, rooms), shell: s, rooms, dropped: carry, late, moved };
}
function coreOf(s: Shell): [number, number, number, number] {
  const f = [...s.footprint(1)], x = f.map(ux), z = f.map(uz);
  return [least(x), least(z), most(x), most(z)];
}
const cache = new Map<string, Build>();
export function generate(id: BuildId): Build {
  const k = `${id.style}/${id.type}/${id.v}/${id.seed}`;
  let b = cache.get(k);
  if (!b) { b = generateRaw(id); if (cache.size > 8) cache.clear(); cache.set(k, b); }
  return b;
}
/** Only what a page needs. The rest holds functions, which cannot be sent from a worker. */
export const plain = (b: Build): Build => { const { shell: _s, rooms: _r, dropped: _d, late: _l, moved: _m, ...rest } = b as Build & Partial<Raw>; return rest; };
function count(cells: Cell[]): [string, number][] {
  const n = new Map<string, number>();
  for (const c of cells) { const q = cost(c); if (q) n.set(itemId(c.b), (n.get(itemId(c.b)) ?? 0) + q); }
  return [...n].sort((a, b) => b[1] - a[1]);
}
/** Structure rises layer by layer, sweeping around the building; furniture and yards keep the order they were designed in. */
function sortFor(phase: Phase, cells: Cell[]) {
  if (phase === 'furniture' || phase === 'detail' || phase === 'lighting') return cells;
  if (!cells.length) return cells;
  const cx = cells.reduce((t, c) => t + c.x, 0) / cells.length, cz = cells.reduce((t, c) => t + c.z, 0) / cells.length;
  if (phase === 'foundation' || phase === 'floors') return [...cells].sort((a, b) => a.y - b.y || a.z - b.z || a.x - b.x);
  const ang = (c: Cell) => Math.atan2(c.z - cz, c.x - cx);
  return [...cells].sort((a, b) => a.y - b.y || ang(a) - ang(b));
}
export { opp };
