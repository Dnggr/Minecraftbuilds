import { GRAIN, block, hasBlock } from './blocks';
import { DX, DZ, opp } from './grid';
import type { RoomKind } from './plans';
import { ORD, Shell, k2, nice, ux, uz, type V } from './shell';

export interface Room { v: V; k: number; kind: RoomKind; cells: Set<number>; y: number; /** Wonders name their rooms and say how high each one is. */ name?: string; ceil?: number }
const FULL = (b: string) => block(b).solid;
/** Things a player can walk through or over without jumping. */
const SOFT = new Set(['carpet', 'plant', 'torch', 'vine', 'sign', 'banner', 'candle', 'ladder']);
export const passable = (b: string | undefined) => !b || SOFT.has(block(b).shape);

const ROOM_NAME: Record<RoomKind, string> = {
  studio: 'living room', living: 'living room', kitchen: 'kitchen', dining: 'dining room', bedroom: 'bedroom', master: 'main bedroom', study: 'study', bath: 'bathroom',
  library: 'library', shop: 'shop floor', stock: 'stock room', bar: 'bar', forge: 'forge', workshop: 'workshop', chapel: 'prayer hall', vestry: 'entrance room',
  throne: 'throne room', barracks: 'barracks', armory: 'armory', stable: 'stable', hayloft: 'hayloft', garden: 'garden room', storage: 'storage room', office: 'office',
  lookout: 'lookout', lamproom: 'lamp room', brewery: 'brewing room', gallery: 'gallery', hall: 'entrance hall', engine: 'machine room', lounge: 'lounge', lab: 'lab', map: 'map room', mill: 'milling room',
};

export function interior(s: Shell): Room[] {
  const reserved = Array.from({ length: Math.max(...s.vols.map((v) => v.S)) }, () => new Set<number>());
  const keepOpen = reserved.map(() => new Set<number>());
  const { door } = s;
  for (let i = 1; i <= 2; i++) reserved[0].add(k2(door.x, door.z - i));
  linkRooms(s, reserved, keepOpen);
  const rooms = partition(s, reserved);
  for (const r of rooms) furnish(s, r, reserved[r.k]);
  light(s, rooms, reserved);
  return rooms;
}

// ---- Floors, stairs and doorways -----------------------------------------
interface Node { v: V; k: number }
function linkRooms(s: Shell, reserved: Set<number>[], keepOpen: Set<number>[]) {
  const nodes: Node[] = [];
  for (const v of s.vols) for (let k = 0; k < v.S; k++) if (!v.voids.includes(k)) nodes.push({ v, k });
  const done = new Set<string>([`${s.plan.door}:0`]), id = (n: Node) => `${n.v.id}:${n.k}`;
  const flights: { v: V; k: number; put: () => void; text: string; open: Set<number> }[] = [];
  const doorways: { cells: [number, number][]; y: number }[] = [];
  const tryDoorway = (n: Node): boolean => {
    const y = s.plane(n.k) + 1, best: { cost: number; cells: [number, number][]; ends: number[] }[] = [];
    for (const u of s.vols) {
      if (u === n.v || !done.has(`${u.id}:${n.k}`)) continue;
      const A = n.v.region[n.k], B = u.region[n.k];
      for (const c of A) for (let f = 0; f < 4; f++) {
        const walls: [number, number][] = [];
        let x = ux(c) + DX[f], z = uz(c) + DZ[f];
        while (walls.length < 3 && !A.has(k2(x, z)) && !B.has(k2(x, z))) { walls.push([x, z]); x += DX[f]; z += DZ[f]; }
        if (!walls.length || !B.has(k2(x, z))) continue;
        if (keepOpen[n.k].has(c) || keepOpen[n.k].has(k2(x, z))) continue;
        if (walls.some(([a, b]) => s.winAt.has(y * 65536 + k2(a, b)) || s.winAt.has((y + 1) * 65536 + k2(a, b)))) continue;
        const mid = walls[0], score = Math.abs(mid[0] - (n.v.cx + u.cx) / 2) + Math.abs(mid[1] - (n.v.cz + u.cz) / 2);
        // Leave the block beside a doorway standing: corners make poor doorways.
        best.push({ cost: walls.length * 6 + score, cells: walls, ends: [c, k2(x, z)] });
      }
    }
    if (!best.length) return false;
    best.sort((a, b) => a.cost - b.cost);
    const { cells, ends } = best[0];
    doorways.push({ cells, y });
    for (const [x, z] of cells) {
      s.g.del(x, y, z); s.g.del(x, y + 1, z);
      // What is left of a post above the opening rests on the wall fill beside it, so it goes up with the fill.
      for (let q = y + 2; q < s.plane(n.k + 1); q++) { const c = s.g.get(x, q, z); if (c && s.steps[c.step].title.startsWith('Raise the')) c.step++; }
    }
    for (const e of ends) reserved[n.k].add(e);
    return true;
  };
  const shaft = (q: number, front: number, y: number) => { for (let i = 0; i < s.H + 3; i++) { s.air.add((y + i) * 65536 + q); if (i !== s.H - 1) s.air.add((y + i) * 65536 + front); } };
  /** No wall runs straight up past the new floor, so stand a post in the room and hang the ladder on that. */
  const tryPost = ({ v, k }: Node): boolean => {
    const lo = v.region[k - 1], hi = v.region[k], y = s.plane(k - 1) + 1, H = s.H;
    const busy = (a: number, c: number) => reserved[a].has(c) || keepOpen[a].has(c);
    const opts = [...lo].filter((q) => hi.has(q) && !busy(k - 1, q) && !keepOpen[k].has(q)).flatMap((q) => [2, 1, 3, 0].map((f) => ({ q, f, w: k2(ux(q) - DX[f], uz(q) - DZ[f]), fr: k2(ux(q) + DX[f], uz(q) + DZ[f]) })))
      .filter((o) => lo.has(o.w) && !busy(k - 1, o.w) && lo.has(o.fr) && hi.has(o.fr) && !keepOpen[k - 1].has(o.fr) && !keepOpen[k].has(o.fr))
      .map((o) => ({ ...o, score: (hi.has(o.w) ? 4 : 0) + (lo.has(k2(ux(o.w) - DX[o.f], uz(o.w) - DZ[o.f])) ? 3 : 0) + (o.f === 2 ? 0 : 1) })).sort((a, b) => a.score - b.score);
    const c = opts[0];
    if (!c) return false;
    for (const a of [k - 1, k]) { reserved[a].add(c.q); reserved[a].add(c.fr); keepOpen[a].add(c.q); }
    keepOpen[k - 1].add(c.w);
    shaft(c.q, c.fr, y);
    flights.push({ v, k, open: new Set([c.q]), text: `Stand a post of ${nice(s.p.wood.log)} ${H - 1} blocks tall, then fix a ladder to it up through a one-block hole.`,
      put: () => { for (let i = 0; i < H; i++) { if (i < H - 1) s.g.set(ux(c.w), y + i, uz(c.w), s.p.wood.log); s.g.set(ux(c.q), y + i, uz(c.q), 'ladder', c.f); } } });
    return true;
  };
  const tryStairs = (n: Node): boolean => {
    const { v, k } = n; if (k === 0 || v.voids.includes(k - 1) || !done.has(`${v.id}:${k - 1}`)) return false;
    const lo = v.region[k - 1], hi = v.region[k], H = s.H, base = s.plane(k - 1), y = base + 1;
    const bad = (c: number) => reserved[k - 1].has(c) || keepOpen[k - 1].has(c);
    let best: { score: number; run: number[]; f: number } | null = null;
    for (const c of lo) for (let f = 0; f < 4; f++) for (const side of [(f + 1) & 3, (f + 3) & 3]) {
      const at = (i: number) => k2(ux(c) + DX[f] * i, uz(c) + DZ[f] * i), run: number[] = [];
      let ok = lo.has(at(-1)) && hi.has(at(H)) && !keepOpen[k - 1].has(at(-1));
      let score = 0;
      for (let i = 0; i < H && ok; i++) {
        const q = at(i); run.push(q);
        if (!lo.has(q) || !hi.has(q) || bad(q)) ok = false;
        const wx = ux(q) + DX[side], wz = uz(q) + DZ[side];
        if (lo.has(k2(wx, wz)) || !s.g.has(wx, y + i, wz)) ok = false; // must hug a wall, and not the opening of a bay window
        if (s.winAt.has((y + i) * 65536 + k2(wx, wz))) score += 1;
      }
      if (!ok) continue;
      // Keep a free lane beside the flight.
      const lane = (side + 2) & 3;
      for (let i = -1; i <= H; i++) { const q = k2(ux(at(i)) + DX[lane], uz(at(i)) + DZ[lane]); if (!lo.has(q) || !hi.has(q)) ok = false; }
      if (!ok) continue;
      if (side === 0) score -= 3; // a flight on the back wall keeps the front windows clear
      if (side === 2) score += 4;
      if (!best || score < best.score) best = { score, run, f };
    }
    if (best) {
      const { run, f } = best, b = s.p.wood.stair, open = new Set(run.slice(Math.max(0, H - 4)));
      run.forEach((q, i) => { reserved[k - 1].add(q); if (i < H - 1) keepOpen[k - 1].add(q); if (i >= Math.max(0, H - 4)) keepOpen[k].add(q); });
      const d = (q: number, i: number) => k2(ux(q) + DX[f] * i, uz(q) + DZ[f] * i);
      reserved[k - 1].add(d(run[0], -1)); reserved[k].add(d(run[H - 1], 1)); keepOpen[k].add(d(run[H - 1], 1)); keepOpen[k - 1].add(d(run[0], -1));
      run.forEach((q, i) => { for (let a = 1; a <= 3; a++) s.air.add((y + i + a) * 65536 + q); });
      for (let a = 0; a <= 2; a++) { s.air.add((y + a) * 65536 + d(run[0], -1)); s.air.add((y + H + a) * 65536 + d(run[H - 1], 1)); }
      flights.push({ v, k, open, text: `Run ${H} ${nice(b)} up along the wall and leave the hole above them open so you do not hit your head.`, put: () => run.forEach((q, i) => s.g.set(ux(q), y + i, uz(q), b, f)) });
      return true;
    }
    // Too small for stairs: a ladder on a solid wall.
    const c = [...lo].filter((q) => hi.has(q) && !reserved[k - 1].has(q) && !keepOpen[k - 1].has(q)).map((q) => {
      for (const f of [2, 1, 3, 0]) { // direction the ladder faces
        const wx = ux(q) - DX[f], wz = uz(q) - DZ[f]; let ok = !lo.has(k2(wx, wz)) && lo.has(k2(ux(q) + DX[f], uz(q) + DZ[f])) && hi.has(k2(ux(q) + DX[f], uz(q) + DZ[f]));
        for (let i = 0; i < H && ok; i++) if (!s.g.solid(wx, y + i, wz)) ok = false;
        if (ok) return { q, f, score: (f === 2 ? 0 : 1) + (reserved[k].has(q) ? 9 : 0) + Math.abs(ux(q) - v.cx) * 0.1 };
      }
      return null;
    }).filter((q) => q !== null).sort((a, b) => a.score - b.score)[0];
    if (!c) return tryPost(n);
    const fr = k2(ux(c.q) + DX[c.f], uz(c.q) + DZ[c.f]);
    for (const a of [k - 1, k]) { reserved[a].add(c.q); reserved[a].add(fr); keepOpen[a].add(c.q); }
    shaft(c.q, fr, y);
    flights.push({ v, k, open: new Set([c.q]), text: `Fix a ladder from the floor below up through a one-block hole.`, put: () => { for (let i = 0; i < H; i++) s.g.set(ux(c.q), y + i, uz(c.q), 'ladder', c.f); } });
    return true;
  };
  for (let guard = 0; guard < 60; guard++) {
    const n = nodes.find((q) => !done.has(id(q)) && ((q.k > 0 && q.v.id === s.plan.door && tryStairs(q)) || tryDoorway(q) || tryStairs(q)));
    if (!n) break;
    done.add(id(n));
  }
  const left = nodes.filter((n) => !done.has(id(n)));
  if (left.length) throw new Error(`Unreachable: ${left.map((n) => `${n.v.label} storey ${n.k}`).join(', ')}`);
  // Lay the upper floors now that the stair openings are known.
  const maxS = Math.max(...s.vols.map((v) => v.S));
  for (let k = 1; k < maxS; k++) {
    const y = s.plane(k), fl = flights.filter((f) => f.k === k);
    const here = s.vols.filter((v) => k < v.S && !v.voids.includes(k));
    if (!here.length) continue;
    s.begin('floors', `Lay the ${ORD[k]} floor`, `Take the roof off in your head and work from inside. Lay ${nice(s.p.floor)} across at height ${y + 1}, level with the ring in the wall. ${[...new Set(fl.map((f) => f.text))].join(' ')}`,
      'Build the stairs first and stand on them while you lay the floor around them.', s.plane(k + 1));
    for (const f of fl) f.put();
    for (const v of here) for (const c of v.inner[k - 1]) {
      if (!v.mask[k].has(c) || fl.some((f) => f.v === v && f.open.has(c))) continue;
      if (s.vols.some((u) => u.prio < v.prio && k < u.S && u.mask[k].has(c))) continue;
      s.g.put(ux(c), y, uz(c), s.p.floor);
    }
  }
  for (const [k, set] of keepOpen.entries()) for (const c of set) reserved[k].add(c);
}

// ---- Rooms -----------------------------------------------------------------
function partition(s: Shell, reserved: Set<number>[]): Room[] {
  const rooms: Room[] = [];
  const maxS = Math.max(...s.vols.map((v) => v.S));
  for (let k = 0; k < maxS; k++) {
    const walls: { put: () => void; name: string }[] = [];
    for (const v of s.vols) {
      if (k >= v.S || v.voids.includes(k)) continue;
      const reg = v.region[k], kinds = v.rooms[k] ?? ['storage'], y = s.plane(k) + 1;
      if (!reg.size) continue;
      const xs = [...reg].map(ux), zs = [...reg].map(uz), W = Math.max(...xs) - Math.min(...xs) + 1, D = Math.max(...zs) - Math.min(...zs) + 1;
      let split: Set<number>[] | null = null;
      if (kinds.length > 1 && v.shape === 'rect') {
        const alongX = W >= D, a0 = alongX ? Math.min(...xs) : Math.min(...zs), L = alongX ? W : D, pos = (c: number) => (alongX ? ux(c) : uz(c));
        const cand = Array.from({ length: Math.max(0, L - 6) }, (_, i) => a0 + 3 + i).sort((p, q) => Math.abs(p - a0 - (L - 1) / 2) - Math.abs(q - a0 - (L - 1) / 2));
        for (const p of cand) {
          const line = [...reg].filter((c) => pos(c) === p).sort((a, b) => a - b);
          if (line.some((c) => reserved[k].has(c)) || line.length < 3) continue;
          const st = alongX ? 256 : 1, ends = [line[0] - st, line[line.length - 1] + st];
          if (ends.some((e) => [0, 1, 2, 3].some((i) => !s.g.solid(ux(e), y + i, uz(e))))) continue;
          const gap = line[Math.floor(line.length / 2)];
          const block2 = s.style.modern ? s.p.wall : s.p.wood.planks;
          const A = new Set([...reg].filter((c) => pos(c) < p)), B = new Set([...reg].filter((c) => pos(c) > p));
          const first = [...A].some((c) => reserved[k].has(c) && k === 0 && Math.abs(ux(c) - s.door.x) < 1) || k > 0;
          split = first ? [A, B] : [B, A];
          walls.push({ name: `${ROOM_NAME[kinds[0]]} from the ${ROOM_NAME[kinds[1]] === ROOM_NAME[kinds[0]] ? 'one beside it' : ROOM_NAME[kinds[1]]}`, put: () => { for (const c of line) for (let i = 0; i < s.H - 1; i++) if (!(c === gap && i < 2)) s.g.put(ux(c), y + i, uz(c), block2); } });
          const o = alongX ? 1 : 256; reserved[k].add(gap - o); reserved[k].add(gap + o);
          break;
        }
      }
      if (split) split.forEach((cells, i) => rooms.push({ v, k, kind: kinds[i], cells, y }));
      else rooms.push({ v, k, kind: kinds[0], cells: new Set(reg), y });
    }
    if (walls.length) {
      s.begin('rooms', `Divide the ${ORD[k]} floor`, `Build a wall of ${nice(s.style.modern ? s.p.wall : s.p.wood.planks)} ${s.H - 1} blocks high to split the ${walls.map((w) => w.name).join(', and the ')}. Leave a doorway one wide and two high in the middle.`, undefined, s.plane(k + 1));
      walls.forEach((w) => w.put());
    }
  }
  return rooms;
}

// ---- Furniture ---------------------------------------------------------------
/** [along the wall, out from the wall, height, block, facing relative to the room, variant] */
type Bit = [number, number, number, string, number?, number?];
interface Item { say: string; bits: Bit[]; centre?: boolean }

function items(s: Shell): Record<string, () => Item> {
  const { p, r } = s, W = p.wood, F = p.furn, A = p.accent, md = !!s.style.modern;
  const bed = `${A}_bed`, rug = `${A}_carpet`, pot = hasBlock(`potted_${p.flower}`) ? `potted_${p.flower}` : 'potted_fern', cab = md ? p.furn.full : W.planks;
  const candle = `${A === 'white' ? 'red' : 'white'}_candle`, metalB = p.metal, stat = md ? 'smooth_quartz' : 'stone_bricks';
  const table = (w: number, d: number, chairs: boolean): Bit[] => {
    const b: Bit[] = [];
    for (let a = 0; a < w; a++) for (let o = 0; o < d; o++) b.push([a, o + 1, 0, F.slab, 0, 1]);
    if (chairs) for (let a = 0; a < w; a++) { b.push([a, 0, 0, W.stair, 2, 0], [a, d + 1, 0, W.stair, 0, 0]); }
    b.push([w >> 1, 1, 1, candle]);
    return b;
  };
  return {
    bed: () => ({ say: 'a bed with a side table', bits: [[0, 0, 0, bed, 2, 1], [0, 1, 0, bed, 2, 0], [1, 0, 0, 'barrel'], [1, 0, 1, candle]] }),
    bunk: () => ({ say: 'a bed with a chest at its foot', bits: [[0, 0, 0, bed, 2, 1], [0, 1, 0, bed, 2, 0], [0, 2, 0, 'chest', 0]] }),
    bigbed: () => ({ say: 'a double bed with a carved headboard and two side tables', bits: [[0, 1, 0, bed, 2, 1], [0, 2, 0, bed, 2, 0], [1, 1, 0, bed, 2, 1], [1, 2, 0, bed, 2, 0], [0, 0, 0, W.stripped], [1, 0, 0, W.stripped], [0, 0, 1, W.slab], [1, 0, 1, W.slab], [-1, 1, 0, 'barrel'], [2, 1, 0, 'barrel'], [-1, 1, 1, candle], [2, 1, 1, candle]] }),
    wardrobe: () => ({ say: 'a wardrobe', bits: [[0, 0, 0, W.stripped], [1, 0, 0, W.stripped], [0, 0, 1, W.stripped], [1, 0, 1, W.stripped], [0, 0, 2, W.slab], [1, 0, 2, W.slab]] }),
    chests: () => ({ say: 'two chests', bits: [[0, 0, 0, 'chest', 0], [1, 0, 0, 'chest', 0]] }),
    barrel1: () => ({ say: 'a barrel', bits: [[0, 0, 0, 'barrel']] }),
    crate: () => ({ say: 'a crate with a candle on it', bits: [[0, 0, 0, W.planks], [0, 0, 1, candle]] }),
    pot: () => ({ say: 'a potted plant', bits: [[0, 0, 0, pot]] }),
    chest: () => ({ say: 'a chest', bits: [[0, 0, 0, 'chest', 0]] }),
    craft: () => ({ say: 'a crafting table and a furnace', bits: [[0, 0, 0, 'crafting_table', 0], [1, 0, 0, 'furnace', 0]] }),
    counter: () => ({ say: 'a kitchen counter with a smoker and a sink', bits: [[0, 0, 0, 'smoker', 0], [1, 0, 0, F.stair, 2, 1], [2, 0, 0, 'water_cauldron'], [3, 0, 0, F.stair, 2, 1], [1, 0, 2, W.trapdoor, 0, 1], [3, 0, 2, W.trapdoor, 0, 1], [3, 0, 1, pot]] }),
    counter2: () => ({ say: 'a short counter with a furnace and a barrel', bits: [[0, 0, 0, 'furnace', 0], [1, 0, 0, cab], [2, 0, 0, 'barrel'], [1, 0, 1, candle]] }),
    table2: () => ({ say: 'a small table with two chairs', bits: table(1, 1, true), centre: true }),
    table4: () => ({ say: 'a table for four', bits: table(2, 1, true), centre: true }),
    table8: () => ({ say: 'a long table for eight', bits: table(4, 2, true), centre: true }),
    sofa: () => ({ say: 'a sofa on a rug', bits: [[0, 0, 0, F.stair, 2], [1, 0, 0, F.stair, 2], [2, 0, 0, F.stair, 2], [0, 1, 0, rug], [1, 1, 0, rug], [2, 1, 0, rug], [0, 2, 0, rug], [1, 2, 0, rug], [2, 2, 0, rug]] }),
    armchair: () => ({ say: 'an armchair with a plant beside it', bits: [[0, 0, 0, F.stair, 2], [1, 0, 0, W.planks], [1, 0, 1, pot]] }),
    fireplace: () => ({ say: 'a fireplace', bits: [[0, 0, 0, stat], [2, 0, 0, stat], [1, 0, 0, 'campfire'], [0, 0, 1, stat], [2, 0, 1, stat], [0, 0, 2, 'stone_brick_slab', 0, 1], [1, 0, 2, 'stone_brick_slab', 0, 1], [2, 0, 2, 'stone_brick_slab', 0, 1], [0, 0, 3, candle], [2, 0, 3, pot]] }),
    books: () => ({ say: 'a wall of bookshelves', bits: [0, 1, 2].flatMap((a) => [0, 1, 2].map((y): Bit => [a, 0, y, (a + y) % 4 === 3 ? 'chiseled_bookshelf' : 'bookshelf'])) }),
    booktall: () => ({ say: 'a narrow bookcase', bits: [[0, 0, 0, 'bookshelf'], [0, 0, 1, 'bookshelf'], [0, 0, 2, 'bookshelf'], [0, 0, 3, W.slab]] }),
    stack: () => ({ say: 'free-standing bookshelves', bits: [0, 1, 2].flatMap((a): Bit[] => [[a, 1, 0, 'bookshelf'], [a, 1, 1, 'bookshelf'], [a, 1, 2, W.slab]]), centre: true }),
    lectern: () => ({ say: 'a lectern', bits: [[0, 0, 0, 'lectern', 0]] }),
    desk: () => ({ say: 'a desk with a chair', bits: [[0, 0, 0, F.slab, 0, 1], [1, 0, 0, F.slab, 0, 1], [2, 0, 0, 'barrel'], [0, 0, 1, candle], [1, 1, 0, W.stair, 0]] }),
    maptable: () => ({ say: 'a map table with chairs', bits: [[0, 1, 0, 'cartography_table'], [1, 1, 0, 'cartography_table'], [0, 0, 0, W.stair, 2], [1, 2, 0, W.stair, 0]], centre: true }),
    cartog: () => ({ say: 'a cartography table and a loom', bits: [[0, 0, 0, 'cartography_table'], [1, 0, 0, 'loom', 0]] }),
    bath: () => ({ say: 'a bath', bits: [[0, 0, 0, 'water_cauldron'], [1, 0, 0, 'water_cauldron'], [2, 0, 0, 'smooth_quartz'], [2, 0, 1, pot]] }),
    sink: () => ({ say: 'a sink with a mirror', bits: [[0, 0, 0, 'water_cauldron'], [0, 0, 2, 'glass_pane']] }),
    shopcounter: () => ({ say: 'a sales counter', bits: [[0, 1, 0, cab], [1, 1, 0, cab], [2, 1, 0, cab], [0, 1, 1, pot], [2, 1, 1, candle]], centre: true }),
    shelf: () => ({ say: 'display shelves', bits: [[0, 0, 0, 'barrel'], [1, 0, 0, 'barrel'], [0, 0, 1, 'barrel'], [1, 0, 1, 'chest', 0], [0, 0, 2, W.slab]] }),
    goods: () => ({ say: 'a goods display', bits: [[0, 0, 0, 'hay_block'], [1, 0, 0, 'melon'], [0, 0, 1, 'pumpkin']] }),
    barrels: () => ({ say: 'stacked barrels', bits: [[0, 0, 0, 'barrel'], [1, 0, 0, 'barrel'], [0, 0, 1, 'barrel'], [1, 0, 1, candle]] }),
    store: () => ({ say: 'a storage wall of chests between log posts', bits: [[0, 0, 0, W.stripped], [0, 0, 1, W.stripped], [0, 0, 2, W.stripped], [1, 0, 0, 'chest', 0], [2, 0, 0, 'chest', 0], [1, 0, 1, W.slab, 0, 1], [2, 0, 1, W.slab, 0, 1], [1, 0, 2, 'barrel'], [2, 0, 2, 'barrel']] }),
    aisle: () => ({ say: 'a free-standing storage row', bits: [0, 1, 2, 3].flatMap((a): Bit[] => [[a, 1, 0, 'barrel'], [a, 1, 1, a % 2 ? 'barrel' : 'chest', 0]]), centre: true }),
    bar: () => ({ say: 'the bar with stools and barrels behind it', bits: [0, 1, 2, 3].flatMap((a): Bit[] => [[a, 0, 0, 'barrel'], [a, 0, 1, a % 2 ? 'barrel' : 'bookshelf'], [a, 2, 0, F.full], [a, 3, 0, W.stair, 0]]).concat([[0, 2, 1, candle], [3, 2, 1, pot]]) }),
    brew: () => ({ say: 'a brewing stand and a cauldron', bits: [[0, 0, 0, F.full], [0, 0, 1, 'brewing_stand'], [1, 0, 0, 'water_cauldron']] }),
    forge: () => ({ say: 'the forge: a blast furnace set around an open fire', bits: [[0, 0, 0, 'blast_furnace', 0], [1, 0, 0, 'campfire'], [2, 0, 0, 'blast_furnace', 0], [0, 0, 1, 'bricks'], [2, 0, 1, 'bricks'], [0, 0, 2, 'bricks'], [1, 0, 2, 'bricks'], [2, 0, 2, 'bricks']] }),
    anvil: () => ({ say: 'an anvil', bits: [[0, 0, 0, 'anvil', 0]], centre: true }),
    tools: () => ({ say: 'a smithing table and a grindstone', bits: [[0, 0, 0, 'smithing_table'], [1, 0, 0, 'grindstone', 0]] }),
    quench: () => ({ say: 'a water trough', bits: [[0, 0, 0, 'water_cauldron'], [1, 0, 0, 'cauldron']] }),
    bench: () => ({ say: 'a workbench with a stonecutter', bits: [[0, 0, 0, 'crafting_table'], [1, 0, 0, 'stonecutter', 0], [2, 0, 0, 'fletching_table']] }),
    pew: () => ({ say: 'a pew', bits: [[0, 0, 0, W.stair, 2], [1, 0, 0, W.stair, 2], [2, 0, 0, W.stair, 2]], centre: true }),
    altar: () => ({ say: 'the altar', bits: [[0, 1, 0, p.trim.full], [1, 1, 0, metalB], [2, 1, 0, p.trim.full], [0, 1, 1, candle], [2, 1, 1, candle], [1, 1, 1, 'lantern'], [1, 0, 0, p.trim.full], [1, 0, 1, p.trim.full], [1, 0, 2, metalB], [1, 0, 3, p.trim.slab]] }),
    throne: () => ({ say: 'the throne on its platform', bits: [[0, 0, 0, p.trim.full], [1, 0, 0, F.stair, 2], [2, 0, 0, p.trim.full], [0, 0, 1, metalB], [2, 0, 1, metalB], [0, 0, 2, 'lantern'], [2, 0, 2, 'lantern'], [1, 1, 0, rug], [1, 2, 0, rug], [1, 3, 0, rug]] }),
    rack: () => ({ say: 'a weapon rack', bits: [[0, 0, 0, 'smithing_table'], [1, 0, 0, W.fence], [1, 0, 1, W.fence], [2, 0, 0, 'fletching_table'], [0, 0, 1, W.slab], [2, 0, 1, W.slab]] }),
    target: () => ({ say: 'a target on hay bales', bits: [[0, 0, 0, 'hay_block'], [0, 0, 1, 'target']] }),
    stall: () => ({ say: 'an animal stall with hay and water', bits: [[0, 0, 0, 'hay_block'], [1, 0, 0, 'water_cauldron'], [2, 0, 0, W.fence], [2, 1, 0, W.fence]] }),
    hay: () => ({ say: 'a hay stack', bits: [[0, 0, 0, 'hay_block'], [1, 0, 0, 'hay_block'], [0, 0, 1, 'hay_block']] }),
    hay2: () => ({ say: 'loose bales', bits: [[0, 0, 0, 'hay_block'], [1, 0, 0, 'hay_block'], [0, 1, 0, 'hay_block']], centre: true }),
    bed1: () => ({ say: 'a raised planting bed', bits: [0, 1, 2].flatMap((a): Bit[] => [[a, 0, 0, a === 1 ? 'moss_block' : 'grass_block'], [a, 0, 1, [p.flower, 'fern', 'azure_bluet'][a]]]) }),
    bed2: () => ({ say: 'an island planting bed', bits: [0, 1, 2].flatMap((a): Bit[] => [[a, 1, 0, 'grass_block'], [a, 1, 1, [ 'fern', p.flower, 'red_tulip'][a]], [a, 2, 0, 'grass_block'], [a, 2, 1, ['dandelion', 'fern', p.flower][a]]]), centre: true }),
    compost: () => ({ say: 'a potting bench', bits: [[0, 0, 0, 'barrel'], [1, 0, 0, F.full], [0, 0, 1, pot], [1, 0, 1, 'potted_fern']] }),
    treepot: () => ({ say: 'a potted tree', bits: [[0, 0, 0, 'podzol'], [0, 0, 1, W.log], [0, 0, 2, 'flowering_azalea_leaves']], centre: true }),
    beacon: () => ({ say: 'the great lamp', bits: [[0, 0, 0, p.trim.full], [0, 0, 1, 'sea_lantern'], [0, 0, 2, 'ochre_froglight']], centre: true }),
    telescope: () => ({ say: 'a telescope by the window', bits: [[0, 0, 0, W.fence], [0, 0, 1, 'lightning_rod']], centre: true }),
    plant: () => ({ say: 'a plant on a stand', bits: [[0, 0, 0, W.planks], [0, 0, 1, pot]] }),
    statue: () => ({ say: 'a display plinth', bits: [[0, 0, 0, p.trim.full], [0, 0, 1, metalB]], centre: true }),
    showcase: () => ({ say: 'a glass display case', bits: [[0, 0, 0, p.trim.full], [0, 0, 1, 'amethyst_cluster'], [1, 0, 0, p.trim.full], [1, 0, 1, pot]] }),
    engine: () => ({ say: 'a machine block with pipes', bits: [[0, 0, 0, 'blast_furnace', 0], [1, 0, 0, 'piston'], [2, 0, 0, metalB], [0, 0, 1, metalB], [1, 0, 1, 'observer', 0], [2, 0, 1, 'lightning_rod'], [0, 0, 2, 'lightning_rod']] }),
    servers: () => ({ say: 'a control cabinet', bits: [[0, 0, 0, 'observer', 0], [1, 0, 0, 'observer', 0], [0, 0, 1, 'observer', 0], [1, 0, 1, 'observer', 0], [0, 0, 2, 'smooth_stone_slab'], [1, 0, 2, 'smooth_stone_slab']] }),
    turbine: () => ({ say: 'the main turbine', bits: [0, 1, 2].flatMap((a): Bit[] => [[a, 1, 0, a === 1 ? 'red_concrete' : metalB], [a, 1, 1, p.trim.full], [a, 2, 0, a === 1 ? 'piston' : metalB], [a, 2, 1, p.trim.slab]]), centre: true }),
    millstone: () => ({ say: 'the millstone', bits: [[0, 1, 0, 'smooth_stone'], [1, 1, 0, 'smooth_stone'], [0, 2, 0, 'smooth_stone'], [1, 2, 0, 'smooth_stone'], [0, 1, 1, 'smooth_stone_slab'], [1, 2, 1, 'smooth_stone_slab'], [1, 1, 1, 'grindstone', 0]], centre: true }),
    enchant: () => ({ say: 'an enchanting table', bits: [[0, 0, 0, 'enchanting_table']], centre: true }),
    ender: () => ({ say: 'an ender chest', bits: [[0, 0, 0, 'ender_chest', 0]] }),
    rug: () => ({ say: 'a rug', bits: [0, 1, 2].flatMap((a) => [0, 1].map((o): Bit => [a, o, 0, (a + o) % 2 && r ? rug : A === 'white' ? 'light_gray_carpet' : 'white_carpet'])), centre: true }),
    music: () => ({ say: 'a jukebox', bits: [[0, 0, 0, 'jukebox'], [1, 0, 0, 'note_block']] }),
  };
}
const SCRIPT: Record<RoomKind, [string, number][]> = {
  studio: [['bed', 1], ['craft', 1], ['counter2', 1], ['chests', 1], ['table2', 1], ['plant', 1], ['booktall', 1], ['rug', 1]],
  living: [['fireplace', 1], ['sofa', 1], ['table4', 1], ['craft', 1], ['booktall', 2], ['chest', 1], ['armchair', 1], ['plant', 1]],
  kitchen: [['counter', 1], ['counter2', 1], ['barrels', 1], ['table2', 1], ['craft', 1], ['plant', 1], ['chest', 1]],
  dining: [['table8', 1], ['table4', 1], ['shelf', 1], ['fireplace', 1], ['plant', 2], ['barrels', 1]],
  bedroom: [['bed', 2], ['wardrobe', 1], ['desk', 1], ['chest', 1], ['rug', 1], ['plant', 1], ['booktall', 1]],
  master: [['bigbed', 1], ['bed', 1], ['wardrobe', 2], ['armchair', 1], ['desk', 1], ['rug', 1], ['plant', 1], ['chests', 1]],
  study: [['desk', 1], ['books', 2], ['enchant', 1], ['lectern', 1], ['armchair', 1], ['booktall', 1], ['rug', 1], ['plant', 1]],
  bath: [['bath', 1], ['sink', 2], ['wardrobe', 1], ['plant', 1], ['chest', 1]],
  library: [['books', 5], ['stack', 4], ['table4', 1], ['lectern', 2], ['armchair', 1], ['enchant', 1], ['booktall', 3], ['rug', 1]],
  shop: [['shopcounter', 1], ['shelf', 3], ['aisle', 1], ['goods', 2], ['barrels', 1], ['chests', 1], ['plant', 1]],
  stock: [['store', 2], ['barrels', 2], ['shelf', 1], ['desk', 1], ['chest', 1], ['goods', 1], ['crate', 1], ['pot', 1]],
  bar: [['bar', 1], ['fireplace', 1], ['table4', 3], ['table2', 3], ['barrels', 2], ['music', 1], ['plant', 1]],
  forge: [['forge', 1], ['anvil', 1], ['tools', 1], ['quench', 1], ['bench', 1], ['chests', 1], ['barrels', 1], ['rack', 1]],
  workshop: [['bench', 1], ['tools', 1], ['craft', 1], ['anvil', 1], ['barrels', 2], ['chests', 1], ['quench', 1]],
  chapel: [['altar', 1], ['pew', 8], ['lectern', 1], ['plant', 2], ['statue', 1]],
  vestry: [['pew', 1], ['chest', 1], ['booktall', 1], ['plant', 1], ['lectern', 1]],
  throne: [['throne', 1], ['table8', 1], ['rack', 2], ['fireplace', 1], ['statue', 2], ['armchair', 2], ['plant', 2], ['rug', 1]],
  barracks: [['bunk', 4], ['rack', 1], ['table2', 1], ['chests', 1], ['target', 1]],
  armory: [['rack', 3], ['tools', 1], ['chests', 1], ['target', 1], ['anvil', 1], ['barrels', 1]],
  stable: [['stall', 5], ['hay', 3], ['barrels', 1], ['quench', 1], ['chest', 1]],
  hayloft: [['chests', 1], ['barrels', 1], ['hay', 4], ['hay2', 3], ['barrels', 1], ['chests', 1], ['bunk', 1]],
  garden: [['bed1', 6], ['bed2', 3], ['treepot', 2], ['compost', 1], ['table2', 1], ['quench', 1]],
  storage: [['store', 4], ['aisle', 2], ['barrels', 3], ['chests', 2], ['chest', 1], ['craft', 1], ['hay', 1], ['barrel1', 1], ['crate', 1], ['pot', 1]],
  office: [['desk', 2], ['shelf', 1], ['booktall', 2], ['armchair', 1], ['cartog', 1], ['chest', 1], ['plant', 1]],
  lookout: [['telescope', 1], ['chest', 1], ['desk', 1], ['target', 1], ['barrels', 1], ['armchair', 1]],
  lamproom: [['beacon', 1], ['chest', 1], ['barrels', 1]],
  brewery: [['brew', 2], ['barrels', 3], ['chests', 1], ['counter2', 1], ['table2', 1]],
  gallery: [['showcase', 3], ['statue', 3], ['sofa', 1], ['plant', 2], ['rug', 1], ['books', 1]],
  hall: [['sofa', 1], ['fireplace', 1], ['rug', 1], ['plant', 2], ['statue', 1], ['shopcounter', 1], ['booktall', 2], ['armchair', 1]],
  engine: [['turbine', 2], ['engine', 3], ['servers', 2], ['tools', 1], ['chests', 1], ['barrels', 1], ['desk', 1]],
  lounge: [['sofa', 2], ['fireplace', 1], ['table2', 1], ['music', 1], ['books', 1], ['plant', 2], ['bar', 1]],
  lab: [['brew', 2], ['servers', 1], ['bed1', 2], ['desk', 1], ['showcase', 1], ['chests', 1], ['ender', 1]],
  map: [['maptable', 1], ['cartog', 1], ['books', 1], ['lectern', 1], ['chest', 1], ['booktall', 1], ['armchair', 1]],
  mill: [['millstone', 1], ['barrels', 3], ['hay', 2], ['chests', 1], ['craft', 1], ['store', 1]],
};

const ONCE = new Set(['altar', 'throne', 'forge', 'bar', 'shopcounter', 'enchant', 'ender', 'anvil', 'beacon', 'bigbed', 'fireplace', 'music', 'pew', 'craft', 'counter', 'bath', 'telescope', 'millstone', 'table8', 'maptable', 'wardrobe', 'statue']);
function components(s: Shell, room: Room) {
  const w = new Set([...room.cells].filter((c) => s.g.has(ux(c), room.y - 1, uz(c)) && passable(s.g.get(ux(c), room.y, uz(c))?.b) && passable(s.g.get(ux(c), room.y + 1, uz(c))?.b)));
  let n = 0; const size = w.size, seen = new Set<number>();
  for (const c of w) { if (seen.has(c)) continue; n++; const q = [c]; seen.add(c); while (q.length) { const a = q.pop()!; for (const o of [1, -1, 256, -256]) if (w.has(a + o) && !seen.has(a + o)) { seen.add(a + o); q.push(a + o); } } }
  return { n, size, w };
}

export function furnish(s: Shell, room: Room, reserved: Set<number>) {
  const lib = items(s), { g, r } = s, y0 = room.y, ceil = room.ceil ?? s.plane(room.k + 1);
  const placed = new Map<string, number>();
  const called = room.name ?? ROOM_NAME[room.kind], say = room.name ? '' : `${room.k > 0 || s.vols.length > 1 ? `, ${s.vols.length > 1 && room.v.label !== ROOM_NAME[room.kind] ? `${room.v.label}, ` : ''}${ORD[room.k]} floor` : ''}`;
  s.begin('furniture', `Furnish the ${called}`, '', undefined, ceil);
  const info = s.steps[s.steps.length - 1];
  // Glass counts: low furniture may stand against a window wall.
  const isWall = (c: number) => !room.cells.has(c) && g.has(ux(c), y0, uz(c)) && !['door', 'stairs', 'ladder'].includes(block(g.get(ux(c), y0, uz(c))!.b).shape);
  const area = room.cells.size;
  let base = components(s, room);
  const attempt = (it: Item, c: number, f: number): boolean => {
    // Curved walls rarely run straight behind a whole piece, so half of its back is enough there.
    const back = it.bits.filter(([, o, y]) => o === 0 && y === 0), held = room.name ? back.filter(([a]) => isWall(k2(ux(c) + DX[(f + 1) & 3] * a - DX[f], uz(c) + DZ[(f + 1) & 3] * a - DZ[f]))).length * 2 >= back.length : false;
    const rt = (f + 1) & 3, cells: { x: number; y: number; z: number; b: string; f: number; h: number }[] = [];
    for (const [a, o, y, b, fr = 0, h = 0] of it.bits) {
      const x = ux(c) + DX[rt] * a + DX[f] * o, z = uz(c) + DZ[rt] * a + DZ[f] * o, q = k2(x, z), soft = block(b).shape === 'carpet';
      if (!room.cells.has(q) || (reserved.has(q) && !soft) || g.has(x, y0 + y, z) || y0 + y >= ceil || (y === 0 && !g.solid(x, y0 - 1, z))) return false;
      if (o === 0 && !it.centre) { const wx = x - DX[f], wz = z - DZ[f]; if (!held && !isWall(k2(wx, wz))) return false; if (FULL(b) && s.winAt.has((y0 + y) * 65536 + k2(wx, wz))) return false; }
      // Shelves and mirrors need the wall behind them at their own height, which a bay window does not give.
      if (o === 0 && y > 0 && !it.centre && !g.has(x - DX[f], y0 + y, z - DZ[f]) && !cells.some((e) => e.x === x && e.z === z && e.y === y0 + y - 1)) return false;
      // A post in a piece of furniture stands upright, whichever way the piece faces.
      cells.push({ x, y: y0 + y, z, b, f: GRAIN.test(b) ? (fr ? ((f + fr) % 2 ? 1 : 2) : 0) : (f + fr) & 3, h });
    }
    const before = base;
    for (const e of cells) g.set(e.x, e.y, e.z, e.b, e.f, e.h);
    const now = components(s, room);
    const near = cells.filter((e) => e.y === y0).some((e) => [1, -1, 256, -256].some((o) => now.w.has(k2(e.x, e.z) + o)));
    if (now.n > before.n || !now.size || !near || now.size < area * 0.3) { for (const e of cells) g.del(e.x, e.y, e.z); return false; }
    base = now;
    return true;
  };
  const all = [...room.cells].sort((a, b) => a - b);
  const cx = all.reduce((t, c) => t + ux(c), 0) / area, cz = all.reduce((t, c) => t + uz(c), 0) / area;
  const zs = all.map(uz), zMin = Math.min(...zs);
  // Pews form rows, so they get their own layout.
  const doPews = () => {
    let n = 0; const it = lib.pew();
    for (let z = zMin + 5; z <= Math.max(...zs) - 3; z += 2) for (const x of [Math.round(room.v.cx) - 4, Math.round(room.v.cx) + 2]) if (attempt(it, k2(x, z), 0)) n++;
    if (n) placed.set(`${n} pews facing the altar`, 1);
  };
  // Big rooms get a second round of everything that can sensibly repeat.
  const plan: [string, number][] = [...SCRIPT[room.kind]];
  if (area < 14) plan.unshift(['crate', 1], ['chest', 1]);
  if (area > 40) plan.push(...SCRIPT[room.kind].filter(([n]) => !ONCE.has(n)));
  // Halls inside a wonder are bigger than any house has.
  if (room.name) for (let n = 90; n < area; n += 90) plan.push(...SCRIPT[room.kind].filter(([q]) => !ONCE.has(q)), ...SCRIPT[room.kind].filter(([q]) => ['fireplace', 'statue', 'table8', 'wardrobe'].includes(q)));
  // Cramped rooms fall back on pieces that fit in any corner.
  for (const n of ['crate', 'chest', 'barrel1', 'pot', 'craft']) plan.push([n, 1]);
  for (const [i, [name, max]] of plan.entries()) {
    if (i >= plan.length - 5 && placed.size >= 4) break;
    if (name === 'pew' && room.kind === 'chapel') { doPews(); continue; }
    let n = 0;
    const it = lib[name]();
    const spots: [number, number][] = [];
    for (const c of all) for (let f = 0; f < 4; f++) if (it.centre || isWall(k2(ux(c) - DX[f], uz(c) - DZ[f]))) spots.push([c, f]);
    let order = r.shuffle(spots);
    if (name === 'altar' || name === 'throne') order = spots.filter(([, f]) => f === 2).sort((a, b) => Math.abs(ux(a[0]) - 1 - Math.round(room.v.cx)) * -0 + Math.abs(ux(a[0]) + (it.bits.length ? -1 : 0) - room.v.cx) - Math.abs(ux(b[0]) - 1 - room.v.cx) || uz(a[0]) - uz(b[0]));
    else if (it.centre && (!room.name || i < 3)) order.sort((a, b) => Math.hypot(ux(a[0]) - cx, uz(a[0]) - cz) - Math.hypot(ux(b[0]) - cx, uz(b[0]) - cz));
    for (const [c, f] of order) { if (n >= max) break; if (area < 12 && it.centre && it.bits.length > 5) break; if (attempt(it, c, f)) n++; }
    if (n) placed.set(it.say, (placed.get(it.say) ?? 0) + n);
  }
  const list = [...placed].map(([t, n]) => (n > 1 ? `${t} (${n} times)` : t));
  if (!list.length) { s.steps.pop(); g.step = s.steps.length - 1; return; }
  const joined = list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}` : list[0];
  info.text = `Work in the ${called}${say}. Place ${joined}. Keep the walkway to every door and stair clear.`;
  if (placed.size > 4) info.tip = 'Start in one corner and go around the walls. Fill the middle last.';
}

// ---- Lighting --------------------------------------------------------------
const lets = (b: string | undefined) => !b || !block(b).solid;
/** Block-light level in and around the building, spread the way the game spreads it. */
export function lightMap(s: Shell, limit?: (x: number, z: number) => boolean) {
  const level = new Map<number, number>(), key = (x: number, y: number, z: number) => (y + 8) * 65536 + k2(x, z);
  const buckets: [number, number, number][][] = Array.from({ length: 16 }, () => []);
  for (const c of s.g.cells.values()) { const l = block(c.b).light; if (l) { level.set(key(c.x, c.y, c.z), l); buckets[l].push([c.x, c.y, c.z]); } }
  const top = Math.max(s.high, ...s.vols.map((v) => s.plane(v.S) + 14));
  const spread = () => { for (let l = 15; l > 1; l--) for (const [x, y, z] of buckets[l]) {
    if (level.get(key(x, y, z)) !== l) continue;
    for (const [a, b, c] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
      const X = x + a, Y = y + b, Z = z + c; if (Y < 0 || Y > top || Math.abs(X) > 90 || Math.abs(Z) > 90) continue;
      if (limit && !limit(X, Z)) continue;
      const kk = key(X, Y, Z); if ((level.get(kk) ?? 0) >= l - 1 || !lets(s.g.get(X, Y, Z)?.b)) continue;
      level.set(kk, l - 1); buckets[l - 1].push([X, Y, Z]);
    }
  } buckets.forEach((b) => { b.length = 0; }); };
  spread();
  /** Tell the map about a lamp placed since. Lamps only ever add light, so nothing else has to be worked out again. */
  const add = (x: number, y: number, z: number) => { const l = block(s.g.get(x, y, z)!.b).light; if (l > (level.get(key(x, y, z)) ?? 0)) { level.set(key(x, y, z), l); buckets[l].push([x, y, z]); spread(); } };
  return Object.assign((x: number, y: number, z: number) => level.get(key(x, y, z)) ?? 0, { add });
}
const HANGABLE = (s: Shell, x: number, y: number, z: number) => { const c = s.g.get(x, y, z); if (!c) return false; const sh = block(c.b).shape; return sh === 'cube' || sh === 'glass' || sh === 'fence' || sh === 'wall' || ((sh === 'stairs' || sh === 'slab') && c.h === 0); };

export function light(s: Shell, rooms: Room[], reserved: Set<number>[]) {
  const { p } = s, rod = p.lamp === 'end_rod', lamp = p.lamp;
  const maxK = Math.max(...rooms.map((r) => r.k)), lv = lightMap(s);
  for (let k = 0; k <= maxK; k++) {
    const here = rooms.filter((r) => r.k === k);
    s.begin('lighting', `Light the ${here[0]?.name ?? `${ORD[k]} floor`}`, `Hang ${nice(lamp)} from the ceiling so no floor block is dark.`,
      'Mobs only spawn at light level 0. Press F3 and check "block light" in the corners.', here[0]?.ceil ?? s.plane(k + 1));
    s.say((has) => `${has(lamp) ? `Hang ${nice(lamp)} from the ceiling so no floor block is dark.` : 'Light every corner so no floor block is dark.'}${has('chain') ? ' Use iron chains where the ceiling is high.' : ''}${rod && has('lantern') ? ' Stand a lantern on the floor or on the furniture where nothing can hang.' : ' Where nothing can hang, stand one on the floor or on the furniture.'}`);
    for (const room of here) {
      const y = room.y, cells = [...room.cells];
      for (let guard = 0; guard < (room.name ? 48 : 24); guard++) {
        const dark = cells.filter((c) => lets(s.g.get(ux(c), y, uz(c))?.b) && (guard + k === 0 && room === here[0] || lv(ux(c), y, uz(c)) < (guard === 0 ? 7 : 4)));
        if (!dark.length) break;
        const tx = dark.reduce((t, c) => t + ux(c), 0) / dark.length, tz = dark.reduce((t, c) => t + uz(c), 0) / dark.length;
        const focus = dark.reduce((a, b) => (Math.hypot(ux(a) - tx, uz(a) - tz) <= Math.hypot(ux(b) - tx, uz(b) - tz) ? a : b));
        const near = cells.slice().sort((a, b) => Math.hypot(ux(a) - ux(focus), uz(a) - uz(focus)) - Math.hypot(ux(b) - ux(focus), uz(b) - uz(focus)));
        let ok = false;
        for (const c of near) {
          const x = ux(c), z = uz(c); if (Math.hypot(x - ux(focus), z - uz(focus)) > 5) break;
          let cy = y + 3; while (cy < y + 16 && !s.g.has(x, cy, z)) cy++;
          if (!HANGABLE(s, x, cy, z) || s.g.has(x, y + 2, z)) continue;
          const at = cy - 1 > y + 4 ? y + 4 : cy - 1; if (at < y + 2) continue;
          let clear = true; for (let q = at; q < cy; q++) if (s.air.has(q * 65536 + c)) clear = false;
          if (!clear) continue;
          for (let q = cy - 1; q > at; q--) s.g.put(x, q, z, 'chain');
          s.g.put(x, at, z, lamp, 0, 1); lv.add(x, at, z); ok = true; break;
        }
        if (!ok) for (const c of near) {
          const x = ux(c), z = uz(c), b = s.g.get(x, y, z), up = rod ? 'lantern' : lamp;
          if (b && FULL(b.b) && !s.g.has(x, y + 1, z)) { s.g.put(x, y + 1, z, up); lv.add(x, y + 1, z); ok = true; break; }
        }
        if (!ok) for (const c of near) {
          const x = ux(c), z = uz(c); if (reserved[k].has(c) || s.g.has(x, y, z) || !s.g.solid(x, y - 1, z) || s.air.has(y * 65536 + c)) continue;
          const b0 = components(s, room); s.g.put(x, y, z, rod ? 'lantern' : lamp); const b1 = components(s, room);
          if (b1.n > b0.n || !b1.size) { s.g.del(x, y, z); continue; }
          lv.add(x, y, z); ok = true; break;
        }
        if (!ok) break;
      }
    }
  }
  void opp;
}
