import { fam, wood, type Fam, type Wood } from './blocks';

export type TypeId =
  | 'cottage' | 'house' | 'manor' | 'tower' | 'shop' | 'tavern' | 'smithy' | 'library' | 'temple' | 'castle'
  | 'barn' | 'greenhouse' | 'warehouse' | 'lighthouse' | 'apartments' | 'mill' | 'wonder';

export type RoofKind =
  | 'gable' | 'steep' | 'low' | 'hip' | 'pagoda' | 'flat' | 'terrace' | 'crenel' | 'dome' | 'cone' | 'spire'
  | 'shed' | 'barrel' | 'mansard' | 'sawtooth' | 'glassgable' | 'glassbarrel' | 'glassdome';

export interface Palette {
  base: Fam; base2: string; wall: string; wall2: string; post: string; trim: Fam; roof: Fam; wood: Wood; furn: Fam;
  floor: string; floor2: string; glass: string; glassBlock: string; accent: string; metal: string; lamp: string; flower: string;
}
export interface WallCtx {
  u: number; v: number; len: number; k: number; S: number; H: number; corner: boolean; axis: 1 | 2; r: number; p: Palette; y: number;
}
type Out = string | [string, number];
export type WinTrim = 'shutter' | 'sill' | 'arch' | 'hood' | 'box' | 'grille' | 'none' | 'fin';

export interface Style {
  id: string; name: string; blurb: string;
  /** Backdrop for the viewer and the cards. */
  sky: string; dusk?: boolean; ground: string;
  palettes: [Palette, Palette, Palette];
  bay: number; H: number; raise: number; over: number;
  win: { w: number; h: number; sill: number; trim: WinTrim[] };
  frame: (c: WallCtx) => Out; infill: (c: WallCtx) => Out; ring: (c: WallCtx) => Out;
  roofs: RoofKind[]; towerRoofs: RoofKind[];
  jetty?: boolean; skirt?: boolean; stilts?: boolean; modern?: boolean;
  details: string[]; yard: string[];
  words: string[]; nouns: Record<Exclude<TypeId, 'wonder'>, string>;
}

const P = (base: string, base2: string, wall: string, wall2: string, post: string, trim: string, roof: string, w: string, furn: string,
  floor: string, floor2: string, glass: string, accent: string, metal: string, lamp: string, flower: string): Palette => ({
  base: fam(base), base2, wall, wall2, post, trim: fam(trim), roof: fam(roof), wood: wood(w), furn: fam(furn), floor, floor2,
  glass: glass ? `${glass}_stained_glass_pane` : 'glass_pane', glassBlock: glass ? `${glass}_stained_glass` : 'glass', accent, metal, lamp, flower,
});
const mix = (r: number, a: string, b: string, k: number) => (r < k ? b : a);
const nouns = (s: string) => {
  const ids: Exclude<TypeId, 'wonder'>[] = ['cottage', 'house', 'manor', 'tower', 'shop', 'tavern', 'smithy', 'library', 'temple', 'castle', 'barn', 'greenhouse', 'warehouse', 'lighthouse', 'apartments', 'mill'];
  const v = s.split('|');
  if (v.length !== ids.length) throw new Error(`Expected ${ids.length} nouns: ${s}`);
  return Object.fromEntries(ids.map((id, i) => [id, v[i]])) as Record<Exclude<TypeId, 'wonder'>, string>;
};

export const STYLES: Style[] = [
  {
    id: 'medieval', name: 'Medieval', blurb: 'Stone ground floors, timber frames and steep tiled roofs.',
    sky: '#bcdcf2', ground: 'grass_block', bay: 4, H: 5, raise: 0, over: 1,
    palettes: [
      P('cobblestone', 'stone_bricks', 'white_terracotta', 'calcite', 'dark_oak_log', 'dark_oak', 'dark_oak', 'spruce', 'spruce', 'oak_planks', 'spruce_planks', '', 'red', 'iron_block', 'lantern', 'poppy'),
      P('stone_bricks', 'cobblestone', 'calcite', 'diorite', 'spruce_log', 'spruce', 'deepslate_tiles', 'oak', 'oak', 'spruce_planks', 'oak_planks', '', 'blue', 'iron_block', 'lantern', 'cornflower'),
      P('mossy_cobblestone', 'mossy_stone_bricks', 'packed_mud', 'mud_bricks', 'stripped_dark_oak_log', 'dark_oak', 'bricks', 'dark_oak', 'dark_oak', 'spruce_planks', 'dark_oak_planks', '', 'green', 'iron_block', 'lantern', 'oxeye_daisy'),
    ],
    win: { w: 2, h: 2, sill: 2, trim: ['shutter', 'box', 'sill'] },
    frame: (c) => (c.k === 0 ? c.p.base2 : c.p.post),
    infill: (c) => (c.k === 0 ? mix(c.r, c.p.base.full, c.p.base2, 0.35) : mix(c.r, c.p.wall, c.p.wall2, 0.2)),
    ring: (c) => (c.corner ? [c.p.post, 0] : [c.p.post, c.axis]),
    roofs: ['steep', 'gable', 'gable'], towerRoofs: ['spire', 'crenel', 'cone'], jetty: true,
    details: ['chimney', 'doorlamps', 'banners', 'hoist'], yard: ['path', 'tree', 'barrels', 'flowers', 'well'],
    words: ['Ashford', 'Bramble', 'Oakhollow', 'Thornwick', 'Millbrook', 'Ravenmoor', 'Copperleaf', 'Stagwood', 'Fenwick', 'Harrowgate', 'Wolfden', 'Kingsferry', 'Aldermere', 'Barrow Hill', 'Greywater', 'Foxglove'],
    nouns: nouns('Country House|Longhouse|Manor|Watchtower|Market House|Tavern|Smithy|Scriptorium|Chapel|Castle|Stable|Herb House|Granary|Beacon|Row Houses|Windmill'),
  },
  {
    id: 'steampunk', name: 'Steampunk', blurb: 'Brick, copper and smoke, with pipes and gears on show.',
    sky: '#e8c79a', ground: 'coarse_dirt', bay: 4, H: 5, raise: 0, over: 1,
    palettes: [
      P('polished_deepslate', 'deepslate_bricks', 'bricks', 'polished_granite', 'dark_oak_log', 'polished_deepslate', 'cut_copper', 'dark_oak', 'dark_oak', 'spruce_planks', 'polished_andesite', 'orange', 'orange', 'waxed_copper_block', 'lantern', 'orange_tulip'),
      P('stone_bricks', 'polished_andesite', 'brown_terracotta', 'mud_bricks', 'polished_basalt', 'exposed_cut_copper', 'oxidized_cut_copper', 'spruce', 'spruce', 'dark_oak_planks', 'spruce_planks', 'yellow', 'yellow', 'waxed_oxidized_copper', 'lantern', 'dandelion'),
      P('polished_blackstone', 'polished_blackstone_bricks', 'red_nether_bricks', 'nether_bricks', 'waxed_copper_block', 'polished_blackstone', 'exposed_cut_copper', 'mangrove', 'mangrove', 'spruce_planks', 'dark_oak_planks', 'orange', 'red', 'waxed_copper_block', 'lantern', 'red_tulip'),
    ],
    win: { w: 2, h: 2, sill: 2, trim: ['arch', 'sill', 'hood'] },
    frame: (c) => (c.v === 1 || c.v === c.H - 1 ? c.p.metal : c.p.post),
    infill: (c) => (c.k === 0 && c.v === 1 ? c.p.base2 : c.p.wall),
    ring: (c) => c.p.trim.full,
    roofs: ['mansard', 'barrel', 'sawtooth'], towerRoofs: ['dome', 'cone', 'mansard'],
    details: ['pipes', 'gear', 'smokestack', 'tank', 'doorlamps'], yard: ['path', 'barrels', 'lampposts', 'crates'],
    words: ['Cogsworth', 'Brasswick', 'Pistonfield', 'Emberly', 'Gearhart', 'Valvemont', 'Steamhollow', 'Rivetgate', 'Clockmere', 'Furnace Row', 'Smokestack', 'Copperline', 'Boilerby', 'Sprocket', 'Tinderbolt', 'Aetherton'],
    nouns: nouns('Inventor House|Foreman House|Baron Mansion|Clock Tower|Gadget Shop|Boiler Bar|Foundry|Archive|Engine Temple|Iron Fortress|Machine Barn|Heated Conservatory|Depot|Signal Light|Workers Block|Power Station'),
  },
  {
    id: 'cyberpunk', name: 'Cyberpunk', blurb: 'Dark towers stacked with neon, signs and rooftop machinery.',
    sky: '#3a2a66', dusk: true, ground: 'gray_concrete', bay: 4, H: 5, raise: 0, over: 0,
    palettes: [
      P('polished_blackstone', 'black_concrete', 'gray_concrete', 'cyan_terracotta', 'polished_deepslate', 'polished_deepslate', 'deepslate_tiles', 'warped', 'polished_blackstone', 'polished_andesite', 'gray_concrete', 'cyan', 'magenta', 'iron_block', 'end_rod', 'allium'),
      P('deepslate_tiles', 'gray_concrete', 'black_concrete', 'blue_terracotta', 'polished_deepslate', 'polished_blackstone', 'polished_blackstone', 'crimson', 'polished_deepslate', 'light_gray_concrete', 'polished_andesite', 'light_blue', 'cyan', 'iron_block', 'end_rod', 'blue_orchid'),
      P('polished_deepslate', 'deepslate_bricks', 'purple_terracotta', 'gray_concrete', 'black_concrete', 'polished_blackstone_bricks', 'polished_deepslate', 'mangrove', 'polished_blackstone', 'gray_concrete', 'polished_andesite', 'pink', 'lime', 'waxed_oxidized_copper', 'end_rod', 'pink_tulip'),
    ],
    win: { w: 3, h: 2, sill: 2, trim: ['hood', 'none', 'sill'] },
    frame: (c) => (c.v === 3 && c.k % 2 === 1 ? `${c.p.accent}_concrete` : c.p.post),
    infill: (c) => (c.v === 1 ? c.p.wall2 : c.p.wall),
    ring: (c) => (c.k % 2 === 0 ? (c.corner || c.u % 6 === 3 ? 'sea_lantern' : `${c.p.accent}_concrete`) : c.p.base2),
    roofs: ['flat', 'terrace', 'shed'], towerRoofs: ['flat', 'terrace', 'dome'], modern: true,
    details: ['neon', 'acunits', 'antenna', 'billboard', 'cables'], yard: ['path', 'neonposts', 'crates', 'planters'],
    words: ['Neon Lotus', 'Sector Nine', 'Glitch', 'Night Market', 'Chrome', 'Zero Hour', 'Blacklight', 'Synth', 'Holo', 'Undercity', 'Static', 'Voltage', 'Midnight', 'Pulse', 'Datastream', 'Afterglow'],
    nouns: nouns('Capsule Lofts|Split-Level Pad|Penthouse|Comms Tower|Noodle Shop|Club|Chop Shop|Data Vault|Machine Shrine|Corporate Citadel|Drone Hangar|Hydroponics Lab|Cargo Hub|Skyway Beacon|Megablock|Reactor'),
  },
  {
    id: 'modern', name: 'Modern', blurb: 'Clean white boxes, big glass, warm wood and flat roofs.',
    sky: '#a9d8f0', ground: 'grass_block', bay: 5, H: 5, raise: 0, over: 0,
    palettes: [
      P('smooth_stone', 'light_gray_concrete', 'white_concrete', 'smooth_quartz', 'stripped_oak_log', 'smooth_quartz', 'smooth_quartz', 'oak', 'smooth_quartz', 'birch_planks', 'light_gray_concrete', '', 'light_blue', 'iron_block', 'end_rod', 'lily_of_the_valley'),
      P('polished_andesite', 'gray_concrete', 'light_gray_concrete', 'white_concrete', 'stripped_dark_oak_log', 'polished_deepslate', 'polished_deepslate', 'dark_oak', 'smooth_quartz', 'birch_planks', 'white_concrete', 'gray', 'orange', 'iron_block', 'end_rod', 'orange_tulip'),
      P('polished_diorite', 'white_concrete', 'smooth_quartz', 'white_terracotta', 'stripped_spruce_log', 'spruce', 'smooth_stone', 'spruce', 'spruce', 'oak_planks', 'smooth_stone', 'light_blue', 'lime', 'iron_block', 'end_rod', 'azure_bluet'),
    ],
    win: { w: 4, h: 3, sill: 1, trim: ['none', 'fin', 'hood'] },
    frame: (c) => (c.k % 2 === 1 ? c.p.post : c.p.wall),
    infill: (c) => (c.k % 2 === 1 && c.axis === 2 ? c.p.post : c.p.wall),
    ring: (c) => c.p.wall2,
    roofs: ['flat', 'terrace', 'shed'], towerRoofs: ['flat', 'terrace', 'flat'], modern: true,
    details: ['canopy', 'balcony', 'solar', 'woodscreen'], yard: ['path', 'pool', 'planters', 'tree', 'flowers'],
    words: ['Skyline', 'Clearwater', 'Horizon', 'Lakeside', 'Birchline', 'Summit', 'Glasshaven', 'Sunset Ridge', 'Whitecap', 'Parkview', 'Linden', 'Cove', 'Westlight', 'Hillcrest', 'Alder', 'Northpoint'],
    nouns: nouns('Studio House|Family Villa|Mansion|Lookout|Boutique|Bistro|Garage Workshop|Public Library|Meditation Hall|Gallery Fortress|Farm Hall|Glasshouse|Storage Hall|Harbour Light|Apartments|Energy Centre'),
  },
  {
    id: 'brutalist', name: 'Brutalist', blurb: 'Raw concrete masses, deep windows and heavy overhangs.',
    sky: '#cfd6da', ground: 'grass_block', bay: 3, H: 5, raise: 0, over: 0,
    palettes: [
      P('andesite', 'polished_andesite', 'light_gray_concrete', 'smooth_stone', 'smooth_stone', 'smooth_stone', 'smooth_stone', 'spruce', 'spruce', 'polished_andesite', 'light_gray_concrete', '', 'orange', 'iron_block', 'lantern', 'orange_tulip'),
      P('polished_deepslate', 'deepslate_bricks', 'gray_concrete', 'polished_deepslate', 'polished_basalt', 'polished_deepslate', 'polished_deepslate', 'dark_oak', 'dark_oak', 'polished_deepslate', 'gray_concrete', '', 'red', 'iron_block', 'lantern', 'red_tulip'),
      P('polished_tuff', 'tuff_bricks', 'light_gray_terracotta', 'dripstone_block', 'polished_tuff', 'polished_tuff', 'polished_tuff', 'mangrove', 'mangrove', 'polished_tuff', 'packed_mud', 'brown', 'yellow', 'waxed_oxidized_copper', 'lantern', 'dandelion'),
    ],
    win: { w: 1, h: 3, sill: 1, trim: ['fin', 'hood', 'fin'] },
    frame: (c) => c.p.post,
    infill: (c) => ((c.y + c.u) % 7 === 0 ? c.p.wall2 : c.p.wall),
    ring: (c) => c.p.trim.full,
    roofs: ['flat', 'crenel', 'terrace'], towerRoofs: ['flat', 'crenel', 'flat'], jetty: true, modern: true,
    details: ['fins', 'roofbox', 'canopy', 'stairtower'], yard: ['path', 'planters', 'tree', 'monolith'],
    words: ['Barbican', 'Monolith', 'Greystack', 'Civic', 'Slabside', 'Bastion', 'Ferro', 'Habitat', 'Plinth', 'Concourse', 'Aggregate', 'Trellick', 'Raster', 'Formwork', 'Basalt', 'Precast'],
    nouns: nouns('Pavilion|Courtyard House|Residence|Observation Tower|Arcade|Canteen|Print Works|Central Library|Cathedral|Ministry|Feed Store|Winter Garden|Depot|Coastal Marker|Housing Block|Power House'),
  },
  {
    id: 'japanese', name: 'Japanese', blurb: 'Dark timber, paper screens and layered curved eaves.',
    sky: '#f6d3da', ground: 'grass_block', bay: 3, H: 5, raise: 1, over: 2,
    palettes: [
      P('stone_bricks', 'andesite', 'white_concrete', 'white_terracotta', 'dark_oak_log', 'dark_oak', 'deepslate_tiles', 'spruce', 'dark_oak', 'bamboo_mosaic', 'spruce_planks', 'white', 'red', 'gold_block', 'lantern', 'pink_tulip'),
      P('cobblestone', 'stone', 'birch_planks', 'white_terracotta', 'spruce_log', 'spruce', 'dark_prismarine', 'cherry', 'spruce', 'bamboo_mosaic', 'spruce_planks', 'white', 'pink', 'gold_block', 'lantern', 'allium'),
      P('polished_andesite', 'stone_bricks', 'calcite', 'white_concrete', 'stripped_mangrove_log', 'mangrove', 'dark_oak', 'mangrove', 'mangrove', 'bamboo_mosaic', 'dark_oak_planks', 'white', 'white', 'gold_block', 'lantern', 'lily_of_the_valley'),
    ],
    win: { w: 2, h: 2, sill: 2, trim: ['grille', 'none', 'grille'] },
    frame: (c) => c.p.post,
    infill: (c) => (c.v === 1 ? c.p.wood.planks : c.p.wall),
    ring: (c) => (c.corner ? [c.p.post, 0] : [c.p.post, c.axis]),
    roofs: ['pagoda', 'hip', 'pagoda'], towerRoofs: ['pagoda', 'pagoda', 'hip'], skirt: true,
    details: ['hanglanterns', 'veranda', 'finial'], yard: ['path', 'cherry', 'stonelantern', 'pond', 'torii', 'bamboo'],
    words: ['Sakura', 'Kiyomizu', 'Hanami', 'Tsuki', 'Kaede', 'Matsu', 'Yukimura', 'Aoba', 'Hoshino', 'Kawabe', 'Shirakawa', 'Fuji View', 'Momiji', 'Tanuki', 'Asagiri', 'Hinode'],
    nouns: nouns('Tea House|Minka|Estate|Pagoda|Tea Shop|Ryokan|Sword Forge|Scroll Hall|Shrine|Castle|Silk Barn|Bonsai House|Rice Store|Harbour Lantern|Machiya Row|Water Mill'),
  },
  {
    id: 'gothic', name: 'Gothic', blurb: 'Tall pointed windows, buttresses and needle spires.',
    sky: '#9aa5c9', ground: 'podzol', bay: 4, H: 6, raise: 0, over: 1,
    palettes: [
      P('cobbled_deepslate', 'deepslate_bricks', 'stone_bricks', 'cracked_stone_bricks', 'polished_deepslate', 'polished_deepslate', 'deepslate_tiles', 'dark_oak', 'dark_oak', 'spruce_planks', 'polished_deepslate', 'red', 'red', 'iron_block', 'lantern', 'wither_rose'),
      P('polished_blackstone', 'polished_blackstone_bricks', 'deepslate_bricks', 'deepslate_tiles', 'polished_blackstone', 'polished_blackstone', 'dark_prismarine', 'spruce', 'spruce', 'polished_andesite', 'polished_blackstone_bricks', 'purple', 'purple', 'gold_block', 'soul_lantern', 'allium'),
      P('andesite', 'stone_bricks', 'polished_diorite', 'diorite', 'stone_bricks', 'stone_bricks', 'polished_blackstone', 'dark_oak', 'dark_oak', 'stone_bricks', 'dark_oak_planks', 'blue', 'blue', 'iron_block', 'lantern', 'cornflower'),
    ],
    win: { w: 1, h: 4, sill: 1, trim: ['arch', 'arch', 'sill'] },
    frame: (c) => c.p.post,
    infill: (c) => (c.k === 0 && c.v === 1 ? c.p.base2 : mix(c.r, c.p.wall, c.p.wall2, 0.22)),
    ring: (c) => (c.u % 4 === 2 ? c.p.base2 : c.p.trim.full),
    roofs: ['steep', 'steep', 'mansard'], towerRoofs: ['spire', 'spire', 'spire'],
    details: ['buttress', 'pinnacles', 'rosewindow', 'doorlamps'], yard: ['path', 'graves', 'deadtree', 'lampposts'],
    words: ['Nightshade', 'Blackthorn', 'Raven', 'Duskmire', 'Hollowmere', 'Crowhurst', 'Mourngate', 'Grimwald', 'Vesper', 'Shadowfen', 'Belladonna', 'Wraithmoor', 'Obsidian', 'Candlewick', 'Moonveil', 'Ashen'],
    nouns: nouns('Gatekeeper Lodge|Rectory|Manor|Spire|Apothecary|Inn|Bell Foundry|Athenaeum|Cathedral|Keep|Carriage House|Poison Garden|Crypt Store|Storm Light|Tenement|Bone Mill'),
  },
  {
    id: 'fantasy', name: 'Fantasy', blurb: 'Bright roofs, crystals and towers no architect would sign off.',
    sky: '#c9b8f0', ground: 'grass_block', bay: 4, H: 5, raise: 0, over: 1,
    palettes: [
      P('stone_bricks', 'mossy_stone_bricks', 'calcite', 'white_terracotta', 'stripped_warped_stem', 'warped', 'purpur_block', 'birch', 'birch', 'oak_planks', 'purpur_block', 'purple', 'purple', 'gold_block', 'lantern', 'allium'),
      P('end_stone_bricks', 'end_stone_bricks', 'birch_planks', 'white_terracotta', 'stripped_cherry_log', 'cherry', 'prismarine_bricks', 'cherry', 'cherry', 'birch_planks', 'cherry_planks', 'light_blue', 'light_blue', 'gold_block', 'lantern', 'pink_tulip'),
      P('mossy_cobblestone', 'mossy_stone_bricks', 'mushroom_stem', 'calcite', 'stripped_crimson_stem', 'crimson', 'crimson', 'warped', 'warped', 'crimson_planks', 'warped_planks', 'lime', 'magenta', 'gold_block', 'lantern', 'blue_orchid'),
    ],
    win: { w: 2, h: 2, sill: 2, trim: ['arch', 'box', 'arch'] },
    frame: (c) => c.p.post,
    infill: (c) => (c.k === 0 && c.v <= 2 ? mix(c.r, c.p.base.full, c.p.base2, 0.4) : mix(c.r, c.p.wall, c.p.wall2, 0.15)),
    ring: (c) => c.p.trim.full,
    roofs: ['steep', 'dome', 'steep'], towerRoofs: ['spire', 'cone', 'dome'], jetty: true,
    details: ['crystals', 'vines', 'finial', 'doorlamps', 'chimney'], yard: ['path', 'mushroom', 'crystalpatch', 'flowers', 'tree'],
    words: ['Starfall', 'Moonpetal', 'Glimmer', 'Everdusk', 'Faewild', 'Sunspire', 'Dreamroot', 'Whisperwind', 'Lumen', 'Amberglass', 'Silverbough', 'Thistledown', 'Wyrmwood', 'Dawnmist', 'Pixiewick', 'Arcana'],
    nouns: nouns('Fairy House|Elven House|Palace|Wizard Tower|Potion Shop|Dragon Inn|Rune Forge|Spell Library|Moon Temple|Sky Castle|Griffin Stable|Crystal Garden|Dwarven Vault|Star Beacon|Treetop Homes|Magic Mill'),
  },
  {
    id: 'nordic', name: 'Nordic', blurb: 'Stacked logs, turf roofs and carved gables against the snow.',
    sky: '#d3e6f2', ground: 'snow_block', bay: 4, H: 5, raise: 1, over: 1,
    palettes: [
      P('cobblestone', 'stone', 'stripped_spruce_log', 'spruce_log', 'spruce_log', 'spruce', 'spruce', 'spruce', 'spruce', 'oak_planks', 'dark_oak_planks', '', 'red', 'iron_block', 'lantern', 'poppy'),
      P('cobbled_deepslate', 'deepslate_bricks', 'spruce_log', 'stripped_spruce_log', 'dark_oak_log', 'dark_oak', 'mossy_cobblestone', 'dark_oak', 'dark_oak', 'spruce_planks', 'dark_oak_planks', '', 'blue', 'iron_block', 'lantern', 'cornflower'),
      P('andesite', 'cobblestone', 'stripped_dark_oak_log', 'dark_oak_log', 'stripped_spruce_log', 'spruce', 'cobbled_deepslate', 'spruce', 'spruce', 'oak_planks', 'spruce_planks', '', 'yellow', 'gold_block', 'lantern', 'dandelion'),
    ],
    win: { w: 1, h: 2, sill: 2, trim: ['shutter', 'sill', 'shutter'] },
    frame: (c) => c.p.post,
    infill: (c) => [c.v % 4 === 0 ? c.p.wall2 : c.p.wall, c.axis],
    ring: (c) => (c.corner ? [c.p.post, 0] : [c.p.post, c.axis]),
    roofs: ['steep', 'gable', 'steep'], towerRoofs: ['spire', 'hip', 'spire'],
    details: ['dragonheads', 'shields', 'chimney', 'doorlamps'], yard: ['path', 'spruce', 'firepit', 'woodpile', 'barrels'],
    words: ['Bjornstad', 'Frostvik', 'Skald', 'Ulfheim', 'Hrafn', 'Stormhavn', 'Eirik', 'Winterfjord', 'Icebreaker', 'Valgard', 'Ironpine', 'Snorri', 'Northwind', 'Sigrun', 'Birka', 'Tyrholm'],
    nouns: nouns('Log Lodge|Family Longhouse|Jarl Hall|Watchtower|Trading Post|Mead Hall|Axe Forge|Rune House|Stave Church|Hill Fort|Goat Barn|Sunroom|Boathouse|Fjord Beacon|Bunkhouse|Sawmill'),
  },
  {
    id: 'desert', name: 'Desert', blurb: 'Thick sandstone walls, domes, shade cloths and roof terraces.',
    sky: '#f5dfae', ground: 'sand', bay: 4, H: 5, raise: 0, over: 0,
    palettes: [
      P('sandstone', 'cut_sandstone', 'smooth_sandstone', 'sandstone', 'cut_sandstone', 'mud_bricks', 'smooth_sandstone', 'acacia', 'acacia', 'cut_sandstone', 'orange_terracotta', 'orange', 'orange', 'gold_block', 'lantern', 'orange_tulip'),
      P('red_sandstone', 'smooth_red_sandstone', 'orange_terracotta', 'terracotta', 'smooth_red_sandstone', 'smooth_sandstone', 'smooth_red_sandstone', 'jungle', 'jungle', 'white_terracotta', 'red_terracotta', 'cyan', 'cyan', 'gold_block', 'lantern', 'cornflower'),
      P('smooth_sandstone', 'chiseled_sandstone', 'white_terracotta', 'smooth_sandstone', 'smooth_sandstone', 'sandstone', 'prismarine_bricks', 'birch', 'acacia', 'cut_sandstone', 'light_blue_terracotta', 'blue', 'blue', 'gold_block', 'lantern', 'blue_orchid'),
    ],
    win: { w: 1, h: 2, sill: 2, trim: ['arch', 'hood', 'grille'] },
    frame: (c) => c.p.post,
    infill: (c) => (c.v === 1 ? c.p.base2 : mix(c.r, c.p.wall, c.p.wall2, 0.12)),
    ring: (c) => c.p.base2,
    roofs: ['crenel', 'terrace', 'dome'], towerRoofs: ['dome', 'crenel', 'dome'],
    details: ['vigas', 'shadecloth', 'windtower', 'doorlamps'], yard: ['path', 'palm', 'well', 'cactuspots', 'barrels', 'crates'],
    words: ['Zahara', 'Mirage', 'Amber Dune', 'Oasis', 'Qasr', 'Saffron', 'Sirocco', 'Tamarind', 'Dunewatch', 'Sahir', 'Golden Sands', 'Nadir', 'Palmyra', 'Jasmine', 'Rihla', 'Copper Sun'],
    nouns: nouns('Mud House|Courtyard House|Sultan Palace|Minaret|Bazaar|Caravanserai|Potter Workshop|House of Scrolls|Sun Temple|Desert Fort|Camel Barn|Oasis Garden|Spice Store|Sand Beacon|Cliff Homes|Grain Mill'),
  },
  {
    id: 'classical', name: 'Classical', blurb: 'White columns, broad steps and gold under a low pediment.',
    sky: '#b5dcef', ground: 'grass_block', bay: 4, H: 6, raise: 2, over: 1,
    palettes: [
      P('polished_diorite', 'quartz_bricks', 'smooth_quartz', 'quartz_bricks', 'quartz_pillar', 'quartz_block', 'bricks', 'birch', 'quartz_block', 'polished_diorite', 'polished_granite', '', 'red', 'gold_block', 'lantern', 'poppy'),
      P('smooth_sandstone', 'cut_sandstone', 'calcite', 'quartz_bricks', 'quartz_pillar', 'smooth_quartz', 'cut_copper', 'oak', 'smooth_quartz', 'smooth_quartz', 'cut_sandstone', 'yellow', 'yellow', 'gold_block', 'lantern', 'dandelion'),
      P('polished_andesite', 'polished_diorite', 'white_terracotta', 'smooth_quartz', 'quartz_pillar', 'quartz_block', 'oxidized_cut_copper', 'dark_oak', 'quartz_block', 'polished_andesite', 'white_concrete', 'light_blue', 'blue', 'gold_block', 'lantern', 'cornflower'),
    ],
    win: { w: 2, h: 3, sill: 2, trim: ['hood', 'sill', 'arch'] },
    frame: (c) => (c.v === 1 || c.v === c.H - 1 ? 'chiseled_quartz_block' : c.p.post),
    infill: (c) => (c.v === 1 ? c.p.wall2 : c.p.wall),
    ring: (c) => (c.u % 4 === 0 ? c.p.metal : c.p.trim.full),
    roofs: ['low', 'hip', 'low'], towerRoofs: ['dome', 'cone', 'dome'],
    details: ['colonnade', 'banners', 'finial'], yard: ['path', 'tree', 'fountain', 'statue', 'flowers'],
    words: ['Aurelia', 'Olympia', 'Marble', 'Corinth', 'Augusta', 'Delphi', 'Laurel', 'Helios', 'Minerva', 'Pantheon', 'Octavia', 'Triton', 'Vesta', 'Apollo', 'Caesar', 'Athena'],
    nouns: nouns('Garden Villa|Atrium House|Patrician Villa|Signal Tower|Forum Shop|Banquet Hall|Mosaic Workshop|Grand Library|Temple|Acropolis|Chariot Stable|Orangery|Horreum|Pharos|Insula|Aqueduct Mill'),
  },
  {
    id: 'tropical', name: 'Tropical', blurb: 'Bamboo and jungle wood on stilts, under big thatched roofs.',
    sky: '#9fe3e0', ground: 'sand', bay: 4, H: 5, raise: 3, over: 2,
    palettes: [
      P('jungle', 'jungle_log', 'bamboo_mosaic', 'bamboo_planks', 'jungle_log', 'jungle', 'bamboo', 'jungle', 'jungle', 'bamboo_planks', 'jungle_planks', '', 'orange', 'waxed_copper_block', 'lantern', 'orange_tulip'),
      P('spruce', 'spruce_log', 'jungle_planks', 'stripped_jungle_log', 'stripped_spruce_log', 'spruce', 'mangrove', 'mangrove', 'spruce', 'bamboo_mosaic', 'spruce_planks', '', 'pink', 'waxed_copper_block', 'lantern', 'pink_tulip'),
      P('acacia', 'acacia_log', 'birch_planks', 'white_terracotta', 'stripped_acacia_log', 'acacia', 'jungle', 'acacia', 'acacia', 'birch_planks', 'acacia_planks', 'light_blue', 'cyan', 'waxed_copper_block', 'lantern', 'blue_orchid'),
    ],
    win: { w: 2, h: 2, sill: 2, trim: ['shutter', 'none', 'hood'] },
    frame: (c) => c.p.post,
    infill: (c) => (c.v === 1 ? c.p.wall2 : c.p.wall),
    ring: (c) => (c.corner ? [c.p.post, 0] : [c.p.post, c.axis]),
    roofs: ['steep', 'hip', 'hip'], towerRoofs: ['cone', 'hip', 'cone'], stilts: true,
    details: ['veranda', 'vines', 'hanglanterns'], yard: ['path', 'palm', 'firepit', 'boatdock', 'flowers'],
    words: ['Coral Bay', 'Mango', 'Lagoon', 'Palm Cove', 'Hibiscus', 'Driftwood', 'Tiki', 'Seabreeze', 'Coconut', 'Papaya', 'Monsoon', 'Turtle Beach', 'Kahuna', 'Reef', 'Sandbar', 'Mahalo'],
    nouns: nouns('Beach House|Stilt House|Island Resort|Lookout|Surf Shop|Beach Bar|Boat Workshop|Reading Lodge|Tiki Temple|Pirate Fort|Coconut Barn|Orchid House|Fishing Store|Reef Light|Hostel|Sugar Mill'),
  },
];
export const styleById = (id: string) => {
  const s = STYLES.find((x) => x.id === id);
  if (!s) throw new Error(`Unknown style ${id}`);
  return s;
};

/** The style's name inside a sentence. Some are proper names and keep their capital. */
/** "Medieval", or "Medieval and steampunk" for a house that mixes two. */
export const styleName = (m: { style: string; mix?: string }) => styleById(m.style).name + (m.mix ? ` and ${inText(styleById(m.mix))}` : '');
export const inText = (s: { name: string }) => (/^(Japanese|Nordic|Gothic)$/.test(s.name) ? s.name : s.name.toLowerCase());
