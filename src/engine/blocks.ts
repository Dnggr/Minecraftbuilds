/** Every block the generator may use. Ids are real Java Edition ids; textures are original recipes. */

export type Shape =
  | 'cube' | 'glass' | 'leaves' | 'slab' | 'stairs' | 'fence' | 'wall' | 'pane' | 'door' | 'trapdoor'
  | 'lantern' | 'torch' | 'chain' | 'rod' | 'carpet' | 'bed' | 'chest' | 'pot' | 'plant' | 'ladder'
  | 'sign' | 'banner' | 'campfire' | 'cauldron' | 'anvil' | 'bell' | 'water' | 'low' | 'lectern'
  | 'grindstone' | 'brewing' | 'candle' | 'crystal' | 'vine' | 'path';

export interface Tex { p: string; c: string[] }
export interface BlockDef {
  id: string;
  name: string;
  shape: Shape;
  side: string;
  top: string;
  bottom: string;
  front?: string;
  /** Light level given off, 0 to 15. */
  light: number;
  /** A full cube that hides what is behind it and that things can hang on. */
  solid: boolean;
  /** Which neighbour must exist before this can be placed. */
  needs?: 'below' | 'behind' | 'hang' | 'dirt';
}

/** Blocks with a grain, which can stand or lie along either axis. */
export const GRAIN = /(?<!mushroom)_(log|stem)$|bamboo_block$|hay_block|pillar|basalt|bone_block|froglight/;

/** Blocks that drop when nothing is below them. */
export const FALLS = new Set(['sand', 'red_sand', 'gravel', 'anvil']);

export const TEXTURES: Record<string, Tex> = {};
export const BLOCKS: Record<string, BlockDef> = {};

const NEEDS: Partial<Record<Shape, BlockDef['needs']>> = {
  door: 'below', torch: 'below', carpet: 'below', pot: 'below', plant: 'dirt', ladder: 'behind',
  sign: 'behind', banner: 'behind', lantern: 'hang', candle: 'below', vine: 'behind', bell: 'hang',
};

const title = (id: string) => {
  const s = id.replace(/_/g, ' ');
  return s[0].toUpperCase() + s.slice(1);
};
function tex(key: string, p: string, ...c: string[]) { TEXTURES[key] = { p, c }; return key; }
interface Opt { top?: string; bottom?: string; front?: string; light?: number; name?: string; needs?: BlockDef['needs'] }
function def(id: string, shape: Shape, side: string, o: Opt = {}) {
  for (const t of [side, o.top, o.bottom, o.front]) if (t && !TEXTURES[t]) throw new Error(`No texture ${t} for ${id}`);
  BLOCKS[id] = {
    id, name: o.name ?? title(id), shape, side, top: o.top ?? side, bottom: o.bottom ?? o.top ?? side, front: o.front,
    light: o.light ?? 0, solid: shape === 'cube', needs: o.needs ?? NEEDS[shape],
  };
}

export function block(id: string): BlockDef {
  const b = BLOCKS[id];
  if (!b) throw new Error(`Unknown block "${id}"`);
  return b;
}
export const hasBlock = (id: string) => id in BLOCKS;
export const allBlocks = () => Object.values(BLOCKS);

// Woods -----------------------------------------------------------------
const WOODS: Record<string, [string, string, string, string]> = {
  // planks, plank seam, bark, stripped
  oak: ['#b9935a', '#94713f', '#6d5533', '#b99a62'],
  spruce: ['#7b5a35', '#5b4125', '#3d2a17', '#7d6039'],
  birch: ['#cdbb80', '#a99659', '#dcd9cf', '#cbb67b'],
  jungle: ['#ab7a55', '#855a3b', '#58461e', '#b08a57'],
  acacia: ['#b15f35', '#8c4523', '#6a6259', '#b36038'],
  dark_oak: ['#4a3119', '#332010', '#3d2f1c', '#654b2f'],
  mangrove: ['#7a3632', '#5a2422', '#554530', '#7b3a33'],
  cherry: ['#e5b5ae', '#c98f89', '#3a2230', '#dc9695'],
  bamboo: ['#c9ae4f', '#a58935', '#8c9440', '#cbb255'],
  crimson: ['#6c3450', '#4d2238', '#5d2025', '#8b3a5b'],
  warped: ['#2f706b', '#1f524f', '#3b3b4f', '#3b9a94'],
  pale_oak: ['#e4dad6', '#c3b7b2', '#5a504e', '#f1eae5'],
};
export interface Wood {
  log: string; stripped: string; planks: string; stair: string; slab: string; fence: string;
  door: string; trapdoor: string; leaves: string;
}
export function wood(n: string): Wood {
  const stem = n === 'crimson' || n === 'warped';
  const bam = n === 'bamboo';
  return {
    log: bam ? 'bamboo_block' : `${n}_${stem ? 'stem' : 'log'}`,
    stripped: bam ? 'stripped_bamboo_block' : `stripped_${n}_${stem ? 'stem' : 'log'}`,
    planks: `${n}_planks`, stair: `${n}_stairs`, slab: `${n}_slab`, fence: `${n}_fence`,
    door: `${n}_door`, trapdoor: `${n}_trapdoor`,
    leaves: stem ? (n === 'crimson' ? 'nether_wart_block' : 'warped_wart_block') : bam ? 'jungle_leaves' : `${n}_leaves`,
  };
}
for (const [n, [pl, seam, bark, strip]] of Object.entries(WOODS)) {
  const w = wood(n);
  const planks = tex(`${n}_planks`, 'planks', pl, seam);
  const b = tex(`${n}_bark`, n === 'birch' ? 'birchbark' : 'bark', bark, seam);
  const s = tex(`${n}_strip`, 'grain', strip, seam);
  const end = tex(`${n}_end`, 'rings', strip, bark);
  def(w.log, 'cube', b, { top: end, name: n === 'bamboo' ? 'Block of bamboo' : undefined });
  def(w.stripped, 'cube', s, { top: end, name: n === 'bamboo' ? 'Block of stripped bamboo' : undefined });
  def(w.planks, 'cube', planks);
  def(w.stair, 'stairs', planks);
  def(w.slab, 'slab', planks);
  def(w.fence, 'fence', planks);
  def(w.door, 'door', tex(`${n}_door`, 'door', pl, seam));
  def(w.trapdoor, 'trapdoor', tex(`${n}_trapdoor`, 'trapdoor', pl, seam));
}
tex('bamboo_mosaic', 'basket', '#c7a84a', '#9f8330');
def('bamboo_mosaic', 'cube', 'bamboo_mosaic');
const LEAVES: Record<string, [string, string]> = {
  oak: ['#4d7f2c', '#35601d'], spruce: ['#3b5f3b', '#284529'], birch: ['#6f9447', '#54752f'], jungle: ['#3f8a1f', '#2b6613'],
  acacia: ['#6f8f2b', '#54701c'], dark_oak: ['#3f6d24', '#2b5016'], mangrove: ['#5a8f2a', '#41701b'], cherry: ['#efb3cd', '#d888ad'],
  pale_oak: ['#7d8780', '#626c66'],
};
for (const [n, c] of Object.entries(LEAVES)) def(`${n}_leaves`, 'leaves', tex(`${n}_leaves`, 'leaves', ...c));
def('flowering_azalea_leaves', 'leaves', tex('azalea', 'blossom', '#5f8330', '#c66bc0'));
def('nether_wart_block', 'cube', tex('nether_wart_block', 'noise', '#7a1512', '#57090a'));
def('warped_wart_block', 'cube', tex('warped_wart_block', 'noise', '#19807d', '#0e5c5b'));

// Stone families --------------------------------------------------------
export interface Fam { full: string; stair: string; slab: string; wall?: string }
const FAMS: Record<string, Fam> = {};
export function fam(n: string): Fam {
  if (WOODS[n]) { const w = wood(n); return { full: w.planks, stair: w.stair, slab: w.slab, wall: w.fence }; }
  const f = FAMS[n];
  if (!f) throw new Error(`Unknown family "${n}"`);
  return f;
}
function stone(full: string, root: string, p: string, colors: string[], wall = true, o: Opt = {}) {
  const t = tex(full, p, ...colors);
  def(full, 'cube', t, o);
  def(`${root}_stairs`, 'stairs', t, { top: o.top, bottom: o.bottom });
  def(`${root}_slab`, 'slab', t, { top: o.top, bottom: o.bottom });
  if (wall) def(`${root}_wall`, 'wall', t);
  FAMS[full] = { full, stair: `${root}_stairs`, slab: `${root}_slab`, wall: wall ? `${root}_wall` : undefined };
}
stone('cobblestone', 'cobblestone', 'cobble', ['#8a8a8a', '#5f5f5f', '#a3a3a3']);
stone('mossy_cobblestone', 'mossy_cobblestone', 'cobble', ['#7f8a72', '#55643f', '#6f8747']);
stone('stone_bricks', 'stone_brick', 'bricks2', ['#7f7f80', '#5c5c5e', '#959596']);
stone('mossy_stone_bricks', 'mossy_stone_brick', 'bricks2', ['#77806a', '#55603f', '#7d9155']);
stone('bricks', 'brick', 'bricks', ['#9b5646', '#c2aa9b', '#86463a']);
stone('mud_bricks', 'mud_brick', 'bricks', ['#8a6a50', '#6a4f3a', '#977759']);
stone('andesite', 'andesite', 'noise', ['#898a8a', '#75767a']);
stone('polished_andesite', 'polished_andesite', 'panel', ['#868a88', '#6b6f6e', '#9aa09d'], false);
stone('diorite', 'diorite', 'noise', ['#c4c4c5', '#a5a5a8']);
stone('polished_diorite', 'polished_diorite', 'panel', ['#c7c8ca', '#a7a8ab', '#dadbdc'], false);
stone('polished_granite', 'polished_granite', 'panel', ['#9c6b59', '#7d5143', '#b07d69'], false);
stone('sandstone', 'sandstone', 'sandstone', ['#dacb9a', '#bfae7b', '#e6dab0']);
stone('smooth_sandstone', 'smooth_sandstone', 'noise1', ['#ddd0a1', '#d3c593'], false);
stone('red_sandstone', 'red_sandstone', 'sandstone', ['#b9642a', '#9a4f1d', '#c97a3d']);
stone('smooth_red_sandstone', 'smooth_red_sandstone', 'noise1', ['#b8642b', '#ad5b25'], false);
stone('prismarine', 'prismarine', 'cobble', ['#5f9f93', '#4a7f78', '#79b7a8']);
stone('prismarine_bricks', 'prismarine_brick', 'bricks2', ['#61a99b', '#478579', '#7cc0b1'], false);
stone('dark_prismarine', 'dark_prismarine', 'tiles', ['#335d4d', '#254538', '#3f6f5d'], false);
stone('nether_bricks', 'nether_brick', 'bricks', ['#33191e', '#1d0d11', '#41222a']);
stone('red_nether_bricks', 'red_nether_brick', 'bricks', ['#4b0a0c', '#2b0405', '#5e1114']);
stone('blackstone', 'blackstone', 'noise', ['#2d262d', '#1f1a20']);
stone('polished_blackstone', 'polished_blackstone', 'panel', ['#37323b', '#272229', '#48424e']);
stone('polished_blackstone_bricks', 'polished_blackstone_brick', 'bricks2', ['#322c35', '#1f1b22', '#443d49']);
stone('cobbled_deepslate', 'cobbled_deepslate', 'cobble', ['#4f4f53', '#37373b', '#606066']);
stone('polished_deepslate', 'polished_deepslate', 'panel', ['#4b4b4f', '#353539', '#5d5d63']);
stone('deepslate_bricks', 'deepslate_brick', 'bricks2', ['#48484c', '#2f2f33', '#59595f']);
stone('deepslate_tiles', 'deepslate_tile', 'tiles', ['#38383b', '#252528', '#46464b']);
stone('tuff_bricks', 'tuff_brick', 'bricks2', ['#646861', '#494d47', '#767b72']);
stone('polished_tuff', 'polished_tuff', 'panel', ['#636862', '#4d514c', '#757a73']);
stone('end_stone_bricks', 'end_stone_brick', 'bricks2', ['#dbe0a3', '#b7bb7e', '#e8edb7']);
stone('purpur_block', 'purpur', 'tiles', ['#aa7daa', '#8b5f8c', '#bb92bb'], false);
stone('smooth_quartz', 'smooth_quartz', 'noise1', ['#ece7e0', '#e4ded6'], false, { name: 'Smooth quartz block' });
stone('quartz_block', 'quartz', 'panel', ['#ece6de', '#d7cfc5', '#f6f2ec'], false, { name: 'Block of quartz' });
stone('cut_copper', 'waxed_cut_copper', 'tiles', ['#c06c50', '#97503a', '#d4836a'], false);
stone('exposed_cut_copper', 'waxed_exposed_cut_copper', 'tiles', ['#a27a65', '#7f5d4c', '#b58f7a'], false);
stone('oxidized_cut_copper', 'waxed_oxidized_cut_copper', 'tiles', ['#519a81', '#3c7863', '#66b197'], false);
// Copper is listed under its waxed ids so it keeps its colour in a real world.
for (const n of ['cut_copper', 'exposed_cut_copper', 'oxidized_cut_copper']) {
  BLOCKS[`waxed_${n}`] = { ...BLOCKS[n], id: `waxed_${n}`, name: title(`waxed_${n}`) };
  delete BLOCKS[n];
  FAMS[n] = { ...FAMS[n], full: `waxed_${n}` };
}
// "Stone" and "smooth stone" have no full matching families, so they are wired by hand.
def('stone', 'cube', tex('stone', 'noise', '#7e7e7e', '#6e6e6e'));
def('stone_stairs', 'stairs', 'stone'); def('stone_slab', 'slab', 'stone');
FAMS.stone = { full: 'stone', stair: 'stone_stairs', slab: 'stone_slab', wall: 'cobblestone_wall' };
tex('smooth_stone', 'panel', '#a3a3a4', '#8a8a8c', '#b2b2b3');
def('smooth_stone', 'cube', 'smooth_stone'); def('smooth_stone_slab', 'slab', 'smooth_stone');
FAMS.smooth_stone = { full: 'smooth_stone', stair: 'stone_stairs', slab: 'smooth_stone_slab', wall: 'andesite_wall' };

// Accent stone ----------------------------------------------------------
const plain: [string, string, string[], Opt?][] = [
  ['chiseled_stone_bricks', 'chisel', ['#7d7d7e', '#58585a', '#9a9a9b']],
  ['cracked_stone_bricks', 'bricks2', ['#76767a', '#4b4b4e', '#8a8a8c']],
  ['chiseled_deepslate', 'chisel', ['#3e3e42', '#26262a', '#57575d']],
  ['chiseled_sandstone', 'chisel', ['#d9ca98', '#b09d68', '#eadfb7']],
  ['cut_sandstone', 'panel', ['#dccd9e', '#bba972', '#e8dcb4']],
  ['chiseled_quartz_block', 'chisel', ['#e9e3da', '#c6bcae', '#f7f3ed']],
  ['quartz_bricks', 'bricks2', ['#e9e3db', '#cbc2b7', '#f4efe8']],
  ['chiseled_tuff_bricks', 'chisel', ['#626660', '#454943', '#7b8078']],
  ['calcite', 'noise', ['#dfe0dc', '#cfd1cc']],
  ['dripstone_block', 'noise', ['#866b5c', '#75594b']],
  ['packed_mud', 'noise', ['#8e6a4f', '#7c5b43']],
  ['terracotta', 'noise1', ['#985e43', '#90573d']],
  ['gold_block', 'metal', ['#f2cf3f', '#cf9f1f', '#fff08a'], { name: 'Block of gold' }],
  ['iron_block', 'metal', ['#d8d8d8', '#aeaeae', '#f1f1f1'], { name: 'Block of iron' }],
  ['waxed_copper_block', 'metal', ['#c26d51', '#9a513b', '#d98a70'], { name: 'Waxed block of copper' }],
  ['waxed_oxidized_copper', 'metal', ['#52a088', '#3d7c67', '#6cb79e']],
  ['amethyst_block', 'crystal', ['#8661bf', '#6a47a0', '#b192e2'], { name: 'Block of amethyst' }],
  ['sculk', 'speck', ['#0d1f26', '#1c6b78']],
  ['obsidian', 'noise', ['#120d1d', '#2c2142']],
  ['snow_block', 'noise1', ['#f3f8fb', '#e6eef3']],
  ['packed_ice', 'noise1', ['#8fb5f0', '#7fa6e6']],
  ['dirt', 'noise', ['#84603f', '#6a4b30']],
  ['coarse_dirt', 'noise', ['#76563a', '#5a4430']],
  ['mud', 'noise', ['#3f3a3f', '#322e33']],
  ['moss_block', 'noise', ['#5d7232', '#4a5d25']],
  ['sponge', 'speck', ['#c6c04b', '#8f8930']],
  ['bone_block', 'grain', ['#dcd7be', '#bdb797'], {}],
  ['redstone_block', 'metal', ['#a81a09', '#7c0f04', '#d43320'], { name: 'Block of redstone' }],
  ['sea_lantern', 'glow', ['#d8ebe3', '#9cc3bd'], { light: 15 }],
  ['glowstone', 'glow', ['#f7cf7a', '#b07f3b'], { light: 15 }],
  ['shroomlight', 'glow', ['#f59a4c', '#d96f28'], { light: 15 }],
  ['pearlescent_froglight', 'glow', ['#f3dff0', '#c99cd0'], { light: 15 }],
  ['verdant_froglight', 'glow', ['#e0f5dc', '#90c99a'], { light: 15 }],
  ['ochre_froglight', 'glow', ['#fbf3c4', '#e0c169'], { light: 15 }],
  ['magma_block', 'speck', ['#51200f', '#f07a1c'], { light: 3 }],
];
for (const [id, p, c, o] of plain) def(id, 'cube', tex(id, p, ...c), o);
tex('quartz_pillar', 'flute', '#ebe5dd', '#cfc6ba'); def('quartz_pillar', 'cube', 'quartz_pillar', { top: 'chiseled_quartz_block' });
tex('purpur_pillar', 'flute', '#ac80ac', '#895d8a'); def('purpur_pillar', 'cube', 'purpur_pillar', { top: 'purpur_block' });
tex('deepslate', 'grain', '#505055', '#3d3d42'); def('deepslate', 'cube', 'deepslate');
tex('basalt', 'grain', '#5b5b60', '#434348'); def('polished_basalt', 'cube', 'basalt', { top: tex('basalt_top', 'rings', '#6c6c72', '#47474c') });
tex('grass_top', 'noise', '#6fa544', '#5c9136'); tex('grass_side', 'grassside', '#84603f', '#6fa544');
def('grass_block', 'cube', 'grass_side', { top: 'grass_top', bottom: 'dirt' });
tex('podzol_top', 'noise', '#6b4a22', '#553817'); def('podzol', 'cube', 'dirt', { top: 'podzol_top' });
tex('sand', 'noise1', '#dccfa0', '#d2c391'); def('sand', 'cube', 'sand');
tex('gravel', 'noise', '#85807d', '#6d6866'); def('gravel', 'cube', 'gravel');
tex('hay_side', 'hay', '#c9a51f', '#9c7410'); tex('hay_top', 'rings', '#d2b22e', '#a47f16'); def('hay_block', 'cube', 'hay_side', { top: 'hay_top', name: 'Hay bale' });
tex('farmland', 'farmland', '#573820', '#3f2714'); def('farmland', 'path', 'dirt', { top: 'farmland' });
tex('path_top', 'noise', '#a88a4e', '#947640'); def('dirt_path', 'path', 'dirt', { top: 'path_top' });

// Dyes ------------------------------------------------------------------
export const DYES: Record<string, string> = {
  white: '#e4e8e9', light_gray: '#8e8e87', gray: '#42474b', black: '#17191e', brown: '#6d4529', red: '#a32b26', orange: '#e67a1c',
  yellow: '#f2c02d', lime: '#74b41c', green: '#5a7320', cyan: '#1a8a94', light_blue: '#42b0da', blue: '#383d9f', purple: '#7b2caf',
  magenta: '#bf46b4', pink: '#ee95b2',
};
const shade = (hex: string, k: number) => '#' + [1, 3, 5].map((i) => {
  const v = parseInt(hex.slice(i, i + 2), 16);
  return Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k))).toString(16).padStart(2, '0');
}).join('');
const mixTerra: Record<string, string> = {
  white: '#d2b2a1', light_gray: '#876b62', gray: '#3a2a24', black: '#251710', brown: '#4d3323', red: '#8f3d2f', orange: '#a15325', yellow: '#ba8523',
  lime: '#687635', green: '#4c532a', cyan: '#575b5b', light_blue: '#716c8a', blue: '#4a3b5b', purple: '#764656', magenta: '#95586c', pink: '#a24e4f',
};
for (const [d, c] of Object.entries(DYES)) {
  const wool = tex(`${d}_wool`, 'wool', c, shade(c, -0.13));
  def(`${d}_wool`, 'cube', wool);
  def(`${d}_carpet`, 'carpet', wool);
  def(`${d}_concrete`, 'cube', tex(`${d}_concrete`, 'noise1', shade(c, -0.06), shade(c, -0.1)));
  def(`${d}_terracotta`, 'cube', tex(`${d}_terracotta`, 'noise1', mixTerra[d], shade(mixTerra[d], -0.06)));
  def(`${d}_bed`, 'bed', wool, { top: tex(`${d}_bed`, 'bedtop', c, '#ece9e2'), bottom: 'oak_planks' });
  def(`${d}_wall_banner`, 'banner', tex(`${d}_banner`, 'banner', c, shade(c, 0.45)), { name: title(`${d}_banner`) });
  const g = tex(`${d}_glass`, 'glass', shade(c, 0.12), shade(c, 0.4));
  def(`${d}_stained_glass`, 'glass', g);
  def(`${d}_stained_glass_pane`, 'pane', g);
  def(`${d}_candle`, 'candle', tex(`${d}_candle`, 'noise1', c, shade(c, -0.12)), { light: 3 });
}
tex('clear_glass', 'glass', '#cfe9f2', '#f4fcff');
def('glass', 'glass', 'clear_glass'); def('glass_pane', 'pane', 'clear_glass');
def('tinted_glass', 'glass', tex('tinted_glass', 'glass', '#3a3342', '#5a5166'));
tex('iron_bars', 'bars', '#8b8f91', '#6c7072'); def('iron_bars', 'pane', 'iron_bars');
tex('copper_grate', 'grate', '#c06c50', '#8f4a35'); def('waxed_copper_grate', 'glass', 'copper_grate');
tex('oxidized_grate', 'grate', '#519a81', '#3a7560'); def('waxed_oxidized_copper_grate', 'glass', 'oxidized_grate');

// Fittings and furniture -------------------------------------------------
tex('iron', 'noise1', '#5d6166', '#4d5156'); tex('ironlight', 'metal', '#cfd2d4', '#a5a9ac', '#eceeef');
tex('lamp', 'glow', '#ffc968', '#d98a2b'); tex('soul', 'glow', '#8df1f3', '#3aa9b5'); tex('white_glow', 'glow', '#ffffff', '#efe3f5');
tex('flame', 'glow', '#ffd257', '#f0761c'); tex('stick', 'grain', '#8a6a3c', '#6b4f2a');
def('lantern', 'lantern', 'lamp', { top: 'iron', light: 15 });
def('soul_lantern', 'lantern', 'soul', { top: 'iron', light: 10 });
def('torch', 'torch', 'stick', { top: 'flame', light: 14 });
def('soul_torch', 'torch', 'stick', { top: 'soul', light: 10 });
def('wall_torch', 'torch', 'stick', { top: 'flame', light: 14, needs: 'behind', name: 'Torch' });
def('chain', 'chain', 'iron', { name: 'Iron chain' });
def('end_rod', 'rod', 'white_glow', { light: 14 });
def('lightning_rod', 'rod', tex('rodcopper', 'metal', '#c26d51', '#9a513b', '#d98a70'));
def('ladder', 'ladder', tex('ladder', 'ladder', '#a07c48', '#7a5a30'));
def('vine', 'vine', tex('vine', 'vine', '#4a7a28', '#2f5718'), { name: 'Vines' });
def('glow_lichen', 'vine', tex('lichen', 'vine', '#7d9e8f', '#a8cbb8'), { light: 7 });
for (const w of ['oak', 'spruce', 'dark_oak', 'birch', 'warped', 'cherry', 'jungle', 'acacia', 'bamboo', 'crimson', 'pale_oak', 'mangrove'])
  def(`${w}_wall_sign`, 'sign', `${w}_planks`, { name: title(`${w}_sign`) });
tex('chest', 'chestside', '#a06f2c', '#5c3d15'); tex('chestf', 'chestfront', '#a06f2c', '#5c3d15', '#c9ccd0'); tex('chestt', 'panel', '#a06f2c', '#5c3d15', '#b7843c');
def('chest', 'chest', 'chest', { front: 'chestf', top: 'chestt' });
tex('ender', 'speck', '#22383a', '#3aa57c'); def('ender_chest', 'chest', 'ender', { light: 7 });
tex('craft', 'crafting', '#a87c45', '#6b4726'); tex('craftt', 'grid3', '#b98d54', '#6b4726'); def('crafting_table', 'cube', 'craft', { top: 'craftt', bottom: 'oak_planks' });
tex('furn', 'cobble', '#7b7b7b', '#5a5a5a', '#8f8f8f'); tex('furnf', 'furnace', '#7b7b7b', '#1f1b1b', '#5a5a5a');
def('furnace', 'cube', 'furn', { front: 'furnf' });
tex('blastf', 'furnace', '#6a6b70', '#2a2220', '#4b4c51'); tex('blast', 'panel', '#6a6b70', '#4b4c51', '#7e7f85'); def('blast_furnace', 'cube', 'blast', { front: 'blastf' });
tex('smokf', 'furnace', '#6d5133', '#241a12', '#4e3820'); def('smoker', 'cube', 'spruce_bark', { front: 'smokf', top: 'furn' });
tex('barrel', 'barrel', '#8a6538', '#5b3f1e'); tex('barrelt', 'rings', '#7d5b32', '#523818'); def('barrel', 'cube', 'barrel', { top: 'barrelt' });
tex('books', 'books', '#a87c45', '#7a5530'); def('bookshelf', 'cube', 'books', { top: 'oak_planks' });
def('chiseled_bookshelf', 'cube', tex('chbooks', 'books', '#9c713c', '#5f3f1f'), { top: 'oak_planks' });
tex('loomf', 'loom', '#b9935a', '#e4e0d2'); def('loom', 'cube', 'oak_planks', { front: 'loomf' });
tex('carto', 'crafting', '#4a3119', '#d8c9a0'); def('cartography_table', 'cube', 'carto', { top: tex('cartot', 'map', '#d8c9a0', '#6e8a5d') });
def('fletching_table', 'cube', tex('fletch', 'crafting', '#cdbb80', '#6b4726'), { top: 'birch_planks' });
def('smithing_table', 'cube', tex('smith', 'crafting', '#3b2c25', '#7d4039'), { top: tex('smitht', 'panel', '#3a3d47', '#22242b', '#4d515e') });
tex('note', 'panel', '#6b442c', '#4a2d1b', '#7d5236'); def('note_block', 'cube', 'note'); def('jukebox', 'cube', 'note', { top: tex('juke', 'rings', '#7d5236', '#2a1b12') });
tex('enchs', 'speck', '#1b1230', '#4a2a7a'); tex('encht', 'enchant', '#8b1f22', '#4ad1c0'); def('enchanting_table', 'low', 'enchs', { top: 'encht', light: 7 });
def('stonecutter', 'low', tex('cutter', 'panel', '#7d7a78', '#5b5856', '#93908d'), { top: 'ironlight' });
def('lectern', 'lectern', 'oak_planks', { top: tex('book', 'map', '#e9e0c6', '#8a6b4a') });
def('grindstone', 'grindstone', tex('grind', 'noise', '#8f8f90', '#7a7a7c'), { top: 'dark_oak_planks' });
def('brewing_stand', 'brewing', 'smooth_stone', { top: 'flame', light: 1 });
def('cauldron', 'cauldron', 'iron'); def('water_cauldron', 'cauldron', 'iron', { top: tex('water', 'water', '#3f76d8', '#5a8fe6'), name: 'Cauldron and water bucket' });
def('water', 'water', 'water', { name: 'Water bucket' });
def('lava', 'water', tex('lava', 'lava', '#e2621a', '#ffb03a'), { light: 15, name: 'Lava bucket' });
def('anvil', 'anvil', 'iron'); def('bell', 'bell', 'gold_block');
def('campfire', 'campfire', 'oak_bark', { top: 'flame', light: 15 }); def('soul_campfire', 'campfire', 'spruce_bark', { top: 'soul', light: 10 });
tex('potclay', 'noise1', '#8b4a36', '#7b3f2d');
const FLOWERS: Record<string, string> = {
  poppy: '#d8281f', dandelion: '#f5d423', cornflower: '#4668e0', allium: '#b878e0', oxeye_daisy: '#f0f0ea', blue_orchid: '#2fb4ee', azure_bluet: '#e6ecef',
  red_tulip: '#d63a24', pink_tulip: '#eab6e0', orange_tulip: '#ea8a2a', lily_of_the_valley: '#fbfbfb', wither_rose: '#2a2320',
};
for (const [n, c] of Object.entries(FLOWERS)) {
  const t = tex(n, 'flower', c, '#4e8a2c'); def(n, 'plant', t); def(`potted_${n}`, 'pot', 'potclay', { top: t, name: `Flower pot and ${n.replace(/_/g, ' ')}` });
}
tex('fern', 'grassy', '#4d8a35', '#35661f'); def('fern', 'plant', 'fern'); def('short_grass', 'plant', tex('shortgrass', 'grassy', '#6fa544', '#4f8030'));
def('potted_fern', 'pot', 'potclay', { top: 'fern', name: 'Flower pot and fern' });
tex('bambooplant', 'reed', '#7da838', '#587a22'); def('potted_bamboo', 'pot', 'potclay', { top: 'bambooplant', name: 'Flower pot and bamboo' }); def('bamboo', 'plant', 'bambooplant');
def('potted_cactus', 'pot', 'potclay', { top: tex('cactus', 'reed', '#4f8030', '#2f5a1c'), name: 'Flower pot and cactus' });
def('dead_bush', 'plant', tex('deadbush', 'grassy', '#8a6330', '#6a4a20'));
def('wheat', 'plant', tex('wheat', 'grassy', '#d3b13a', '#a5852a'), { name: 'Wheat seeds' }); def('carrots', 'plant', tex('carrots', 'grassy', '#3f8f25', '#e07a1c'), { name: 'Carrot' });
def('beetroots', 'plant', tex('beets', 'grassy', '#4a8a2a', '#8f1f2c'), { name: 'Beetroot seeds' });
tex('pumpkin', 'flute', '#d9821f', '#b3630f'); def('pumpkin', 'cube', 'pumpkin'); def('jack_o_lantern', 'cube', 'pumpkin', { name: 'Jack o\'Lantern', front: tex('jack', 'jack', '#d9821f', '#ffd84a'), light: 15 });
tex('melon', 'flute', '#6f9a26', '#4e7216'); def('melon', 'cube', 'melon');
def('amethyst_cluster', 'crystal', tex('cluster', 'crystal', '#b08ae6', '#7e57bd', '#e0caff'), { light: 5, needs: 'below' });
tex('mushred', 'spots', '#b9241f', '#efe9e2'); def('red_mushroom_block', 'cube', 'mushred'); def('mushroom_stem', 'cube', tex('mushstem', 'grain', '#dad5c9', '#c3bdb0'));
def('brown_mushroom_block', 'cube', tex('mushbrown', 'noise1', '#93704f', '#876545'));
def('observer', 'cube', tex('observer', 'panel', '#5f5f60', '#3e3e40', '#777779'), { front: tex('observerf', 'server', '#4a4a4c', '#d8361f') });
def('dispenser', 'cube', 'furn', { front: tex('disp', 'furnace', '#7b7b7b', '#151515', '#8f8f8f') });
def('piston', 'cube', 'furn', { top: 'oak_planks' });
tex('target', 'target', '#e5dcd0', '#c5342b'); def('target', 'cube', 'target');
def('honeycomb_block', 'cube', tex('comb', 'tiles', '#e5941c', '#bd6f10', '#f5ae3c'));
def('beehive', 'cube', tex('hive', 'barrel', '#b98d4a', '#8a642c'));
