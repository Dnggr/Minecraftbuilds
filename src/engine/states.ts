import { GRAIN, block } from './blocks';
import { DX, DZ, opp, type Cell } from './grid';

/** How blocks look at their neighbours in the game: which fences, walls and panes join, which way stairs bend.
 *  The 3D model and the files for the game both read it from here. */
export type Get = (x: number, y: number, z: number) => Cell | undefined;
const COMPASS = ['north', 'east', 'south', 'west'];
/** Full blocks that fences, walls and panes still do not join. */
const SHY = /leaves$|^(carved_)?pumpkin$|^jack_o_lantern$|^melon$/;
const shape = (c?: Cell) => (c ? block(c.b).shape : undefined);

export type Bend = 'straight' | 'inner_left' | 'inner_right' | 'outer_left' | 'outer_right';
export function bend(c: Cell, get: Get): { bend: Bend; /** The way the neighbour that bends it faces. */ by: number } {
  const at = (k: number) => get(c.x + DX[k], c.y, c.z + DZ[k]), stair = (n?: Cell): n is Cell => shape(n) === 'stairs' && n!.h === c.h;
  const free = (k: number) => { const n = at(k); return !(stair(n) && n.f === c.f); }, back = at(c.f), front = at(opp(c.f)), left = (c.f + 3) & 3;
  if (stair(back) && back.f % 2 !== c.f % 2 && free(opp(back.f))) return { bend: back.f === left ? 'outer_left' : 'outer_right', by: back.f };
  if (stair(front) && front.f % 2 !== c.f % 2 && free(front.f)) return { bend: front.f === left ? 'inner_left' : 'inner_right', by: front.f };
  return { bend: 'straight', by: c.f };
}
/** Is the side of this block that faces k a whole square? */
function sturdy(n: Cell, k: number, get: Get) {
  if (SHY.test(n.b)) return false;
  const sh = shape(n); if (sh === 'cube' || sh === 'glass') return true;
  if (sh !== 'stairs') return false;
  const q = bend(n, get); if (q.bend.startsWith('outer')) return false;
  return n.f === k || (q.bend.startsWith('inner') && q.by === k);
}
/** Does the fence, wall or pane c join whatever stands on side k? */
export function joins(c: Cell, k: number, get: Get): boolean {
  const n = get(c.x + DX[k], c.y, c.z + DZ[k]), me = shape(c), it = shape(n); if (!n) return false;
  if (sturdy(n, opp(k), get)) return true;
  if (me === 'fence') return it === 'fence' && c.b.startsWith('nether_brick') === n.b.startsWith('nether_brick');
  return it === 'wall' || it === 'pane';
}
/** Things over a wall that do not rest on the middle of it. */
const ASIDE = new Set(['ladder', 'vine', 'sign', 'banner', 'door']);
const rests = (n?: Cell) => !!n && !ASIDE.has(shape(n)!) && !(n.h > 0 && ['slab', 'stairs', 'lantern', 'trapdoor'].includes(shape(n)!));
/** A wall's four arms and its post. An arm is tall when what is above covers it. */
export function wallOf(c: Cell, get: Get): { arms: ('none' | 'low' | 'tall')[]; post: boolean } {
  const up = get(c.x, c.y + 1, c.z), sh = shape(up), whole = !!up && (['cube', 'glass', 'leaves', 'path'].includes(sh!) || sh === 'carpet' || (['slab', 'stairs', 'trapdoor'].includes(sh!) && !up.h));
  const over = (k: number) => whole || (!!up && (sh === 'wall' || sh === 'fence' || sh === 'pane') && joins(up, k, get));
  const arms = [0, 1, 2, 3].map((k) => (joins(c, k, get) ? (over(k) ? 'tall' : 'low') : 'none')) as ('none' | 'low' | 'tall')[], [n, e, s, w] = arms;
  if (sh === 'wall' && wallOf(up!, get).post) return { arms, post: true };
  const bare = arms.every((a) => a === 'none');
  if (bare || (n === 'none') !== (s === 'none') || (e === 'none') !== (w === 'none')) return { arms, post: true };
  if ((n === 'tall' && s === 'tall') || (e === 'tall' && w === 'tall')) return { arms, post: false };
  return { arms, post: rests(up) };
}

const yes = (v: unknown) => (v ? 'true' : 'false');
/** The exact block state in Java Edition: its id and its properties. */
export function stateOf(c: Cell, get: Get): [string, Record<string, string>] {
  const d = block(c.b), { f, h } = c, facing = COMPASS[f & 3], four = (fn: (k: number) => string) => Object.fromEntries(COMPASS.map((n, k) => [n, fn(k)]));
  const dry = { waterlogged: 'false' };
  if (GRAIN.test(c.b)) return [c.b, { axis: f === 1 ? 'x' : f === 2 ? 'z' : 'y' }];
  switch (d.shape) {
    case 'stairs': return [c.b, { facing, half: h ? 'top' : 'bottom', shape: bend(c, get).bend, ...dry }];
    case 'slab': return [c.b, { type: h ? 'top' : 'bottom', ...dry }];
    case 'leaves': return [c.b, { distance: '7', persistent: 'true', ...dry }];
    case 'fence': case 'pane': return [c.b, { ...four((k) => yes(joins(c, k, get))), ...dry }];
    case 'wall': { const q = wallOf(c, get); return [c.b, { ...four((k) => q.arms[k]), up: yes(q.post), ...dry }]; }
    // The game names a door after the way you look when you place it, which is away from the edge it stands on.
    case 'door': { const F = opp(f), side = (k: number) => { const n = get(c.x + DX[k & 3], c.y, c.z + DZ[k & 3]); return n?.b === c.b && n.f === f; }; return [c.b, { facing: COMPASS[F], half: h ? 'upper' : 'lower', hinge: side(F + 3) && !side(F + 1) ? 'right' : 'left', open: 'false', powered: 'false' }]; }
    case 'trapdoor': return [c.b, { facing, half: h === 1 ? 'top' : 'bottom', open: yes(h === 2), powered: 'false', ...dry }];
    case 'lantern': return [c.b, { hanging: yes(h === 1), ...dry }];
    case 'chain': return [c.b, { axis: 'y', ...dry }];
    case 'rod': return [c.b, c.b === 'end_rod' ? { facing: h ? 'down' : 'up' } : { facing: h ? 'down' : 'up', powered: 'false', ...dry }];
    case 'bed': return [c.b, { facing, occupied: 'false', part: h ? 'head' : 'foot' }];
    case 'chest': return [c.b, c.b === 'ender_chest' ? { facing, ...dry } : { facing, type: 'single', ...dry }];
    case 'candle': return [c.b, { candles: '1', lit: 'true', ...dry }];
    case 'campfire': return [c.b, { facing, lit: 'true', signal_fire: 'false', ...dry }];
    case 'torch': return [c.b, c.b.includes('wall') ? { facing } : {}];
    case 'ladder': return [c.b, { facing, ...dry }];
    case 'sign': return [c.b, { facing, ...dry }];
    case 'banner': case 'anvil': return [c.b, { facing }];
    case 'grindstone': return [c.b, { face: 'floor', facing }];
    case 'lectern': return [c.b, { facing, has_book: 'false', powered: 'false' }];
    case 'bell': return [c.b, { attachment: h ? 'ceiling' : 'floor', facing, powered: 'false' }];
    case 'crystal': return [c.b, { facing: 'up', ...dry }];
    case 'vine': { const on = four((k) => yes(k === opp(f))); return [c.b, c.b === 'glow_lichen' ? { ...on, up: 'false', down: 'false', ...dry } : { ...on, up: 'false' }]; }
    case 'water': return [c.b, { level: h === 1 ? '8' : '0' }];
    case 'brewing': return [c.b, { has_bottle_0: 'false', has_bottle_1: 'false', has_bottle_2: 'false' }];
    case 'cauldron': return [c.b, c.b === 'water_cauldron' ? { level: '3' } : {}];
  }
  const own: Record<string, Record<string, string>> = {
    stonecutter: { facing }, farmland: { moisture: '7' }, wheat: { age: '7' }, carrots: { age: '7' }, beetroots: { age: '3' }, bamboo: { age: '0', leaves: 'none', stage: '0' },
    barrel: { facing, open: 'false' }, dispenser: { facing, triggered: 'false' }, dropper: { facing, triggered: 'false' }, observer: { facing, powered: 'false' }, piston: { facing, extended: 'false' }, sticky_piston: { facing, extended: 'false' },
    chiseled_bookshelf: { facing, ...Object.fromEntries([0, 1, 2, 3, 4, 5].map((i) => [`slot_${i}_occupied`, 'true'])) }, loom: { facing }, carved_pumpkin: { facing }, jack_o_lantern: { facing },
    furnace: { facing, lit: 'false' }, smoker: { facing, lit: 'false' }, blast_furnace: { facing, lit: 'false' }, grass_block: { snowy: 'false' }, podzol: { snowy: 'false' }, mycelium: { snowy: 'false' },
    deepslate: { axis: 'y' }, waxed_copper_grate: dry, waxed_oxidized_copper_grate: dry, beehive: { facing, honey_level: '0' },
    jukebox: { has_record: 'false' }, target: { power: '0' }, note_block: { instrument: 'harp', note: '0', powered: 'false' },
  };
  if (/mushroom_(stem|block)$/.test(c.b)) return [c.b, { ...four(() => 'true'), up: 'true', down: 'true' }];
  return [c.b, own[c.b] ?? {}];
}
