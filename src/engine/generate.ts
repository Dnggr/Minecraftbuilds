import { block } from './blocks';
import { DX, DZ, Grid, Rng, opp, type Cell } from './grid';
import { exterior } from './exterior';
import { interior, type Room } from './interior';
import { makePlan } from './plans';
import { PHASES, Shell, ux, uz, type Phase, type StepInfo } from './shell';
import { styleById, type TypeId } from './styles';

export interface BuildId { style: string; type: TypeId; v: number; seed: number }
export interface Step extends StepInfo { from: number; to: number; needs: [string, number][] }
export interface Build { id: BuildId; cells: Cell[]; steps: Step[]; materials: [string, number][]; size: { w: number; h: number; d: number }; ground: string; min: [number, number, number]; max: [number, number, number]; core: [number, number, number, number] }

/** How many items a cell costs. Two-part blocks are paid for once. */
export const cost = (c: Cell) => ((block(c.b).shape === 'door' || block(c.b).shape === 'bed') && c.h === 1 ? 0 : 1);
export const itemId = (id: string) => (id === 'wall_torch' ? 'torch' : id.replace(/_wall_(banner|sign)$/, '_$1'));

const SOIL = new Set(['grass_block', 'dirt', 'coarse_dirt', 'podzol', 'moss_block', 'mud', 'farmland']);
/** Could a player place this right now, given what already stands? */
export function placeable(g: { get: Grid['get'] }, c: Cell, ground: string): boolean {
  const { x, y, z } = c, d = block(c.b), at = (a: number, b: number, e: number) => g.get(a, b, e);
  const floor = (yy: number) => yy === -1;
  if (d.shape === 'door' && c.h === 1) return at(x, y - 1, z)?.b === c.b;
  if (d.needs === 'below') return floor(y - 1) || !!at(x, y - 1, z);
  if (d.needs === 'dirt') { const b = at(x, y - 1, z)?.b ?? (floor(y - 1) ? ground : ''); return SOIL.has(b) || (c.b === 'bamboo' && b === 'bamboo'); }
  if (d.needs === 'behind') { const b = at(x - DX[c.f], y, z - DZ[c.f]); return !!b && (block(b.b).solid || d.shape !== 'ladder'); }
  if (d.needs === 'hang') return c.h === 1 ? !!at(x, y + 1, z) : floor(y - 1) || !!at(x, y - 1, z);
  return y <= 0 || [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].some(([a, b, e]) => !!at(x + a, y + b, z + e));
}

export interface Raw { shell: Shell; rooms: Room[]; dropped: Cell[]; /** Outside blocks that had to wait for an inside step before anything held them up. */ late: Cell[] }
export function generateRaw(id: BuildId): Build & Raw {
  const style = styleById(id.style), r = new Rng(id.seed);
  const plan = makePlan(style, id.type, id.v, r);
  const s = new Shell(style, plan, id.v, r, id.type);
  s.foundation(); s.walls(); s.roofs(); exterior(s);
  const rooms = interior(s);

  // Phases are ordered; steps keep their order inside a phase. (sort is stable)
  const order = s.steps.map((st, i) => ({ st, i })).sort((a, b) => PHASES.indexOf(a.st.phase) - PHASES.indexOf(b.st.phase));
  const rank = new Map(order.map((o, n) => [o.i, n]));
  const buckets: Cell[][] = order.map(() => []);
  for (const c of s.g.cells.values()) { c.step = rank.get(c.step)!; buckets[c.step].push(c); }

  const built = new Grid(), cells: Cell[] = [], steps: Step[] = [], late: Cell[] = [], inside = PHASES.indexOf('floors');
  let carry: Cell[] = [];
  buckets.forEach((bucket, n) => {
    const info = order[n].st, from = cells.length;
    let todo = [...carry, ...sortFor(info.phase, bucket)];
    carry = [];
    for (;;) {
      const later: Cell[] = [];
      for (const c of todo) {
        if (placeable(built, c, style.ground)) {
          if (PHASES.indexOf(info.phase) >= inside && PHASES.indexOf(order[c.step].st.phase) < inside) late.push(c);
          c.step = steps.length; built.cells.set((c.y + 8) * 65536 + (c.z + 128) * 256 + c.x + 128, c); cells.push(c); }
        else later.push(c);
      }
      if (later.length === todo.length || !later.length) { carry = later; break; }
      todo = later;
    }
    if (cells.length > from) steps.push({ ...info, from, to: cells.length, needs: count(cells.slice(from)) });
  });
  const xs = cells.map((c) => c.x), ys = cells.map((c) => c.y), zs = cells.map((c) => c.z);
  const min: [number, number, number] = [Math.min(...xs), 0, Math.min(...zs)], max: [number, number, number] = [Math.max(...xs), Math.max(...ys), Math.max(...zs)];
  return { id, cells, steps, materials: count(cells), size: { w: max[0] - min[0] + 1, h: max[1] + 1, d: max[2] - min[2] + 1 }, ground: style.ground, min, max, core: coreOf(s), shell: s, rooms, dropped: carry, late };
}
function coreOf(s: Shell): [number, number, number, number] {
  const f = [...s.footprint(1)], x = f.map(ux), z = f.map(uz);
  return [Math.min(...x), Math.min(...z), Math.max(...x), Math.max(...z)];
}
const cache = new Map<string, Build>();
export function generate(id: BuildId): Build {
  const k = `${id.style}/${id.type}/${id.v}/${id.seed}`;
  let b = cache.get(k);
  if (!b) { b = generateRaw(id); if (cache.size > 8) cache.clear(); cache.set(k, b); }
  return b;
}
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
