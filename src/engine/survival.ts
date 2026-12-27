import { block, hasBlock } from './blocks';
import { itemBlock, itemName, type Build } from './generate';

/** What a build asks of someone who plays in survival mode. Everything in the library can be had there (Java 1.21.4). */
export type Trip = 'overworld' | 'nether' | 'end';
const END = /^(end_|purpur)/, NETHER = /quartz|nether|crimson|warped|blackstone|basalt|froglight|^(potted_)?wither_rose$|^(observer|glowstone|shroomlight|soul_lantern|brewing_stand|ender_chest)$/;
export const tripOf = (id: string): Trip => (END.test(id) ? 'end' : NETHER.test(id) ? 'nether' : 'overworld');

/** Costly blocks and an easy stand-in of the same shape, brightness and colour family. */
const CHEAP: Record<string, string> = {
  gold_block: 'yellow_concrete', iron_block: 'light_gray_concrete', redstone_block: 'red_concrete', amethyst_block: 'purple_concrete',
  smooth_quartz: 'white_concrete', quartz_block: 'white_concrete', quartz_bricks: 'white_concrete', chiseled_quartz_block: 'white_concrete', quartz_pillar: 'stripped_birch_log',
  smooth_quartz_slab: 'polished_diorite_slab', quartz_slab: 'polished_diorite_slab', smooth_quartz_stairs: 'polished_diorite_stairs', quartz_stairs: 'polished_diorite_stairs',
  prismarine: 'cyan_terracotta', prismarine_bricks: 'warped_planks', prismarine_brick_slab: 'warped_slab', prismarine_brick_stairs: 'warped_stairs', dark_prismarine: 'warped_planks', dark_prismarine_slab: 'warped_slab', dark_prismarine_stairs: 'warped_stairs',
  sea_lantern: 'glowstone', ochre_froglight: 'shroomlight', pearlescent_froglight: 'shroomlight', verdant_froglight: 'shroomlight',
  end_stone_bricks: 'cut_sandstone', end_stone_brick_slab: 'sandstone_slab', end_stone_brick_stairs: 'sandstone_stairs', end_stone_brick_wall: 'sandstone_wall',
  purpur_block: 'cherry_planks', purpur_pillar: 'stripped_cherry_log', purpur_slab: 'cherry_slab', purpur_stairs: 'cherry_stairs',
  wither_rose: 'cornflower', potted_wither_rose: 'potted_cornflower',
};
export const swapOf = (id: string): string | undefined => CHEAP[id];
export const SWAPS = Object.entries(CHEAP).filter(([a, b]) => hasBlock(a) && hasBlock(b));

const merge = (list: [string, number][]): [string, number][] => { const n = new Map<string, number>(); for (const [id, k] of list) { const to = CHEAP[id] ?? id; n.set(to, (n.get(to) ?? 0) + k); } return [...n].sort((a, b) => b[1] - a[1]); };
/** The same build, step for step, with the costly blocks swapped. Its 3D faces have to be made again. */
export function thrifty(b: Build): Build {
  const steps = b.steps.map((s) => {
    const by = new Map<string, string[]>(); for (const [id] of s.needs) if (CHEAP[id]) by.set(CHEAP[id], [...(by.get(CHEAP[id]) ?? []), itemName(id).toLowerCase()]);
    if (!by.size) return s;
    const note = `Cheap version: ${[...by].map(([to, from]) => `use ${itemName(to).toLowerCase()} where the text says ${from.join(' or ')}`).join(', and ')}.`;
    return { ...s, needs: merge(s.needs), tip: s.tip ? `${s.tip} ${note}` : note };
  });
  return { ...b, faces: undefined, cells: b.cells.map((c) => (CHEAP[c.b] ? { ...c, b: CHEAP[c.b] } : c)), steps, materials: merge(b.materials) };
}

/** Blocks that take more than a pickaxe, hardest first. */
const HOW: [string, RegExp, string][] = [
  ['Wither roses', /wither_rose$/, 'They drop where the Wither kills a mob.'],
  ['Froglights', /froglight$/, 'Let a frog eat a small magma cube in the Nether. The frog\'s colour decides the light.'],
  ['End stone and purpur', /^end_stone|^purpur/, 'Mine end stone in the End. Smelt chorus fruit for purpur.'],
  ['End rods', /^end_rod$/, 'Craft them from a blaze rod and popped chorus fruit from the End.'],
  ['Sea lanterns and prismarine', /prismarine|^sea_lantern$/, 'Guardians at an ocean monument drop the shards and crystals.'],
  ['Gold blocks', /^gold_block$/, 'Nine gold ingots each. Badlands have the most gold ore. A gold farm in the Nether is faster.'],
  ['Iron blocks', /^iron_block$/, 'Nine iron ingots each. Build an iron farm first.'],
  ['Quartz', /quartz/, 'Mine quartz ore in the Nether. One plain block takes four quartz.'],
  ['Blocks of redstone', /^redstone_block$/, 'Nine redstone dust each.'],
  ['Amethyst', /^amethyst/, 'Found in geodes. Clusters need Silk Touch.'],
  ['Old green copper', /oxidized|exposed/, 'Copper takes a long time to turn green. Place it early, then keep the colour with honeycomb.'],
  ['Copper', /^waxed_(copper|cut_copper)/, 'Nine copper ingots a block. Honeycomb keeps the colour.'],
  ['Mushroom blocks', /mushroom_(block|stem)$/, 'Grow giant mushrooms with bone meal and cut them with Silk Touch.'],
  ['Packed ice', /^packed_ice$/, 'Nine ice each, or Silk Touch in an ice spikes biome.'],
  ['Calcite', /^calcite$/, 'Mine it on stony peaks or around amethyst geodes.'],
  ['Blackstone and basalt', /blackstone|basalt/, 'Both lie around in the Nether, most of all in basalt deltas.'],
  ['Crimson and warped wood', /crimson|warped/, 'Cut giant fungi in the Nether.'],
  ['Glowstone and shroomlight', /^(glowstone|shroomlight)$/, 'Glowstone hangs from the Nether roof. Shroomlight grows in giant fungi.'],
  ['Grass, podzol and leaves', /^(grass_block|podzol)$|leaves$/, 'Dig grass blocks and podzol with Silk Touch. Take leaves with shears.'],
  ['Concrete', /concrete$/, 'Four sand, four gravel and one dye make eight powder. Water turns it hard.'],
  ['Stained glass', /stained_glass/, 'Smelt sand, then colour eight glass with one dye.'],
  ['Terracotta', /terracotta$/, 'Dig it in a badlands biome, or smelt clay. One dye colours eight.'],
];
export interface Effort { trip: Trip; /** Stacks of up to 64, 16 or 1. */ stacks: number; hours: number; hard: { name: string; n: number; how: string }[]; costly: number; gold: number }
export const perStack = (id: string) => { const sh = block(itemBlock(id)).shape; return sh === 'bed' ? 1 : sh === 'sign' || sh === 'banner' ? 16 : 64; };
export function effort(b: Build): Effort {
  const trips = new Set(b.materials.map(([id]) => tripOf(id))), left = new Map(b.materials), hard: Effort['hard'] = [];
  for (const [name, test, how] of HOW) { let n = 0; for (const [id, k] of left) if (test.test(id)) { n += k; left.delete(id); } if (n) hard.push({ name, n, how }); }
  const total = b.materials.reduce((a, [, n]) => a + n, 0);
  return { trip: trips.has('end') ? 'end' : trips.has('nether') ? 'nether' : 'overworld', stacks: b.materials.reduce((a, [id, n]) => a + Math.ceil(n / perStack(id)), 0), hours: total / 3600, hard, costly: b.materials.reduce((a, [id, n]) => a + (CHEAP[id] ? n : 0), 0), gold: b.materials.find(([id]) => id === 'gold_block')?.[1] ?? 0 };
}
