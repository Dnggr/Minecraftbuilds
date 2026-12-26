import { Rng } from './grid';
import type { RoofKind, Style, TypeId } from './styles';

export type RoomKind =
  | 'studio' | 'living' | 'kitchen' | 'dining' | 'bedroom' | 'master' | 'study' | 'bath' | 'library' | 'shop' | 'stock' | 'bar'
  | 'forge' | 'workshop' | 'chapel' | 'vestry' | 'throne' | 'barracks' | 'armory' | 'stable' | 'hayloft' | 'garden' | 'storage'
  | 'office' | 'lookout' | 'lamproom' | 'brewery' | 'gallery' | 'hall' | 'engine' | 'lounge' | 'lab' | 'map' | 'mill';

export interface Vol {
  x: number; z: number; w: number; d: number;
  shape: 'rect' | 'round' | 'oct';
  S: number;
  /** Outline growth per storey: positive hangs out over the storey below, negative steps back. */
  grow: number[];
  roof: RoofKind; axis: 1 | 2;
  voids: number[];
  rooms: RoomKind[][];
  windows: 'normal' | 'none' | 'slit' | 'glass' | 'shopfront';
  over?: number;
  open?: boolean;
  label: string;
}
export interface Plan { vols: Vol[]; door: number; doorW: 1 | 2; raise: number; H: number; extras: string[] }

export const TYPES: { id: TypeId; label: string; plural: string }[] = [
  { id: 'cottage', label: 'Starter house', plural: 'Starter houses' },
  { id: 'house', label: 'Family house', plural: 'Family houses' },
  { id: 'manor', label: 'Mansion', plural: 'Mansions' },
  { id: 'tower', label: 'Tower', plural: 'Towers' },
  { id: 'shop', label: 'Shop', plural: 'Shops' },
  { id: 'tavern', label: 'Tavern or restaurant', plural: 'Taverns and restaurants' },
  { id: 'smithy', label: 'Workshop', plural: 'Workshops' },
  { id: 'library', label: 'Library', plural: 'Libraries' },
  { id: 'temple', label: 'Temple or church', plural: 'Temples and churches' },
  { id: 'castle', label: 'Castle', plural: 'Castles' },
  { id: 'barn', label: 'Barn', plural: 'Barns' },
  { id: 'greenhouse', label: 'Greenhouse', plural: 'Greenhouses' },
  { id: 'warehouse', label: 'Storage hall', plural: 'Storage halls' },
  { id: 'lighthouse', label: 'Lighthouse', plural: 'Lighthouses' },
  { id: 'apartments', label: 'Apartments', plural: 'Apartments' },
  { id: 'mill', label: 'Mill or power station', plural: 'Mills and power stations' },
];

const isTent = (r: RoofKind) => ['gable', 'steep', 'low', 'barrel', 'sawtooth', 'shed'].includes(r);

export function makePlan(style: Style, type: TypeId, v: number, r: Rng): Plan {
  const main = style.roofs[v % style.roofs.length];
  const top = style.towerRoofs[v % style.towerRoofs.length];
  const vols: Vol[] = [];
  const extras: string[] = [];
  let door = 0, doorW: 1 | 2 = 1;
  /** Rectangular volume given by its centre line in x and its front edge in z. */
  const rect = (label: string, cx: number, front: number, w: number, d: number, S: number, rooms: RoomKind[][], o: Partial<Vol> = {}): Vol => {
    const vol: Vol = {
      label, x: cx - (w >> 1), z: front - d + 1, w, d, shape: 'rect', S, grow: Array(S).fill(0), roof: main, axis: w >= d ? 1 : 2,
      voids: [], rooms, windows: 'normal', ...o,
    };
    vols.push(vol);
    return vol;
  };
  const jet = (S: number, n = 1) => Array.from({ length: S }, (_, k) => (style.jetty && k > 0 ? n : 0));
  const inset = (S: number) => Array.from({ length: S }, (_, k) => (style.skirt && k > 0 ? -1 : style.jetty && k > 0 ? 1 : 0));
  const wob = r.int(0, 1) * 2;
  // A big dome on a long box looks wrong, so long buildings swap it for another of the style's roofs.
  const long = main === 'dome' ? style.roofs[(v + 1) % style.roofs.length] : main;

  switch (type) {
    case 'cottage': {
      if (v === 0) rect('house', 0, 3, 9 + wob, 7, 1, [['studio']]);
      else if (v === 1) rect('house', 0, 4, 7, 9 + wob, 2, [['living'], ['bedroom']], { grow: jet(2) });
      else {
        rect('house', 0, 3, 11, 7, 1, [['living']]);
        rect('annex', wob ? 2 : -2, -3, 7, 7, 1, [['bedroom']], { axis: 2, roof: isTent(main) ? main : 'flat' });
      }
      break;
    }
    case 'house': {
      if (v === 0) {
        rect('main house', 0, 4, 11 + wob, 9, 2, [['living', 'kitchen'], ['bedroom']], { grow: inset(2), roof: long });
        rect('front wing', 6 + wob / 2, 8, 7, 9, 1, [['dining']], { axis: 2, roof: long });
      } else if (v === 1) {
        rect('main house', 0, 4, 9, 11, 2, [['living'], ['master']], { grow: jet(2), roof: long, axis: 2 });
        rect('side wing', 8, 2, 9, 9, 2, [['kitchen'], ['study']], { axis: 1, roof: long });
      } else {
        rect('main house', 0, 4, 13, 9, 2, [['living', 'dining'], ['bedroom', 'bath']], { roof: long, grow: inset(2) });
        rect('back wing', -2, -4, 9, 9, 1, [['kitchen']], { axis: 2, roof: long });
      }
      break;
    }
    case 'manor': {
      const S = v === 1 ? 3 : 2; doorW = 1;
      rect('central hall', 0, 5, 15, 11, S, S === 3 ? [['hall'], ['lounge'], ['study', 'gallery']] : [['hall'], ['lounge', 'study']], { roof: long });
      const f = v === 2 ? 5 : 8;
      rect('west wing', -11, f, 9, 13 + wob, 2, [['dining', 'kitchen'], ['bedroom', 'bath']], { axis: 2, roof: v === 2 ? top === 'spire' || top === 'cone' ? 'hip' : top : long });
      rect('east wing', 11, f, 9, 13 + wob, 2, [['library'], ['master']], { axis: 2, roof: v === 2 ? top === 'spire' || top === 'cone' ? 'hip' : top : long });
      extras.push('porch');
      break;
    }
    case 'tower': {
      if (v === 0) rect('tower', 0, 4, 7, 7, 5, [['storage'], ['bedroom'], ['study'], ['map'], ['lookout']], { grow: [0, 0, 0, 0, 1], roof: top });
      else if (v === 1) rect('tower', 0, 4, 9, 9, 5, [['hall'], ['kitchen'], ['library'], ['bedroom'], ['lookout']], { shape: 'round', grow: [1, 0, 0, 0, 1], roof: top });
      else {
        rect('tower', 0, 4, 9, 9, 6, [['hall'], ['armory'], ['barracks'], ['study'], ['bedroom'], ['lookout']], { grow: [1, 1, 0, 0, -1, -1], roof: top });
        rect('gate room', 7, 2, 7, 5, 1, [['storage']], { roof: isTent(main) ? main : 'flat' });
      }
      break;
    }
    case 'shop': {
      extras.push('awning', 'signboard');
      if (v === 0) rect('shop', 0, 4, 9 + wob, 9, 2, [['shop'], ['bedroom']], { windows: 'shopfront', grow: inset(2), roof: long });
      else if (v === 1) rect('shop', 0, 5, 7, 11, 3, [['shop'], ['stock'], ['studio']], { windows: 'shopfront', grow: jet(3), axis: 2, roof: long });
      else {
        rect('shop', 0, 4, 13, 9, 1, [['shop', 'stock']], { windows: 'shopfront', roof: long });
        rect('corner tower', -8, 5, 7, 7, 3, [['office'], ['bedroom'], ['lookout']], { roof: top });
      }
      break;
    }
    case 'tavern': {
      extras.push('signboard');
      if (v === 0) {
        rect('main hall', 0, 5, 15, 11, 2, [['bar'], ['bedroom', 'bedroom']], { grow: inset(2), roof: long });
        rect('kitchen', 10, 3, 7, 7, 1, [['kitchen']], { roof: isTent(long) ? long : 'flat' });
        extras.push('porch');
      } else if (v === 1) rect('main hall', 0, 6, 13, 13, 3, [['bar'], ['dining', 'lounge'], ['bedroom', 'bedroom']], { grow: jet(3), roof: long, axis: 2 });
      else {
        rect('main hall', 0, 4, 17, 9, 2, [['bar', 'kitchen'], ['bedroom', 'master']], { roof: long });
        rect('stair tower', -10, 5, 7, 7, 3, [['brewery'], ['storage'], ['lookout']], { shape: 'round', roof: top });
      }
      break;
    }
    case 'smithy': {
      extras.push('bigchimney');
      const S = v === 1 ? 2 : 1;
      rect('workshop', 0, 4, v === 2 ? 11 : 9, 9, S, S === 2 ? [['forge'], ['studio']] : [['forge']], { roof: long, grow: jet(S) });
      rect('open yard', v === 2 ? -9 : 8, v === 1 ? 2 : 4, v === 2 ? 9 : 9, v === 1 ? 7 : 9, 1, [['workshop']], { open: true, roof: isTent(long) ? 'shed' : 'flat', windows: 'none' });
      if (v === 2) rect('store', 8, 2, 7, 7, 2, [['storage'], ['bedroom']], { roof: top });
      break;
    }
    case 'library': {
      doorW = 1;
      if (v === 0) rect('reading hall', 0, 8, 11, 17, 2, [['library'], ['library']], { axis: 2, roof: long, grow: inset(2) });
      else if (v === 1) { rect('library', 0, 6, 15, 13, 3, [['library'], ['library', 'map'], ['study', 'gallery']], { roof: long }); extras.push('porch'); }
      else {
        rect('rotunda', 0, 6, 13, 13, 2, [['library'], ['gallery']], { shape: 'round', roof: top === 'crenel' || top === 'flat' ? 'glassdome' : top });
        rect('west stacks', -10, 3, 9, 7, 1, [['library']], { roof: long }); rect('east stacks', 10, 3, 9, 7, 1, [['study']], { roof: long });
      }
      break;
    }
    case 'temple': {
      const nave = isTent(long) || long === 'pagoda' || long === 'hip' ? long : v === 1 ? 'dome' : long;
      if (v === 0) {
        door = 1;
        rect('nave', 0, 4, 11, 19, 2, [['chapel']], { axis: 2, voids: [1], roof: nave });
        rect('front tower', 0, 10, 7, 7, 4, [['vestry'], ['study'], ['storage'], ['lookout']], { roof: top });
      } else if (v === 1) {
        rect('great hall', 0, 8, 15, 17, 2, [['chapel']], { voids: [1], roof: nave, axis: 2 });
        rect('west tower', -9, 9, 5, 5, 3, [['storage'], ['storage'], ['lookout']], { roof: top }); rect('east tower', 9, 9, 5, 5, 3, [['storage'], ['storage'], ['lookout']], { roof: top });
        extras.push('porch');
      } else {
        rect('sanctuary', 0, 6, 13, 13, 2, [['chapel']], { shape: 'oct', voids: [1], roof: top === 'flat' || top === 'crenel' ? 'dome' : top });
        rect('west room', -9, 2, 7, 7, 1, [['vestry']], { roof: isTent(long) ? long : 'flat' }); rect('east room', 9, 2, 7, 7, 1, [['study']], { roof: isTent(long) ? long : 'flat' });
      }
      extras.push('bell');
      break;
    }
    case 'castle': {
      const round = v !== 1;
      const K = v === 2 ? 19 : 17, D = v === 1 ? 13 : 15, S = v === 0 ? 3 : 2;
      const roof: RoofKind = v === 2 && (isTent(long) || long === 'pagoda' || long === 'hip') ? long : style.skirt ? 'pagoda' : style.modern ? 'terrace' : 'crenel';
      const tr: RoofKind = v === 0 ? top : v === 1 ? (style.skirt ? 'pagoda' : 'crenel') : top;
      rect('keep', 0, 7, K, D, S, S === 3 ? [['throne'], ['dining', 'armory'], ['master', 'library']] : [['throne'], ['barracks', 'master']], { roof });
      const t: RoomKind[][] = [['armory'], ['barracks'], ['storage'], ['lookout']];
      const n = v === 1 ? 3 : 4, w = 7, hx = (K >> 1) + 1;
      const back = 7 - D + 1 + 3;
      for (const [nm, cx, f] of [['front-left tower', -hx, 9], ['front-right tower', hx, 9], ['back-left tower', -hx, back], ['back-right tower', hx, back]] as const)
        rect(nm, cx, f, w, w, n, t.slice(4 - n), { shape: round ? 'round' : 'rect', windows: 'slit', roof: tr, grow: Array.from({ length: n }, (_, k) => (tr === 'crenel' && k === n - 1 ? 1 : 0)) });
      extras.push('gate');
      break;
    }
    case 'barn': {
      rect('barn', 0, 7, v === 1 ? 11 : 13, v === 1 ? 19 : 15, 2, [['stable'], ['hayloft']], { axis: 2, roof: long, voids: v === 2 ? [1] : [] });
      if (v === 0) rect('silo', 9, 2, 7, 7, 3, [['storage'], ['storage'], ['storage']], { shape: 'round', roof: top === 'crenel' ? 'dome' : top, windows: 'slit' });
      if (v === 2) { rect('tack room', -9, 3, 7, 9, 1, [['workshop']], { axis: 2, roof: isTent(long) ? long : 'flat' }); rect('milking shed', 10, 3, 9, 11, 1, [['stable']], { open: true, windows: 'none', roof: isTent(long) ? 'shed' : 'flat', axis: 2 }); }
      extras.push('field');
      break;
    }
    case 'greenhouse': {
      if (v === 0) { rect('glasshouse', 0, 7, 9, 15, 1, [['garden']], { axis: 2, windows: 'glass', roof: 'glassgable' }); rect('potting shed', 7, 2, 7, 7, 1, [['workshop']], { roof: isTent(long) ? long : 'flat' }); }
      else if (v === 1) { rect('glasshouse', 0, 6, 11, 13, 2, [['garden']], { axis: 2, windows: 'glass', roof: 'glassbarrel', voids: [1] }); rect('west wing', -9, 3, 9, 7, 1, [['garden']], { windows: 'glass', roof: 'glassgable' }); rect('east wing', 9, 3, 9, 7, 1, [['lab']], { windows: 'glass', roof: 'glassgable' }); }
      else { rect('dome', 0, 7, 15, 15, 1, [['garden']], { shape: 'round', windows: 'glass', roof: 'glassdome' }); rect('entrance', 0, 10, 7, 5, 1, [['shop']], { roof: isTent(long) ? long : 'flat', axis: 2 }); door = 1; }
      break;
    }
    case 'warehouse': {
      const roof: RoofKind = v === 0 ? long : v === 1 ? 'barrel' : isTent(long) ? 'low' : 'terrace';
      rect('storage hall', 0, 6, v === 1 ? 15 : 19, v === 1 ? 17 : 13, 2, [['storage'], ['storage']], { roof: style.skirt ? long : roof, voids: v === 1 ? [] : [1], axis: v === 1 ? 2 : 1 });
      if (v !== 1) rect('office', v === 0 ? 12 : -12, 5, 7, 7, 2, [['office'], ['bedroom']], { roof: isTent(long) ? long : 'flat' });
      extras.push('dock');
      break;
    }
    case 'lighthouse': {
      const S = 5 + (v === 1 ? 1 : 0);
      const grow = v === 1 ? [2, 1, 1, 0, 0, 0] : v === 2 ? [1, 1, 0, 0, -1] : [1, 1, 0, 0, 0];
      const lamp = S - 1;
      const rm: RoomKind[][] = [['storage'], ['kitchen'], ['bedroom'], ['map'], ['study']].slice(0, lamp) as RoomKind[][];
      rect('tower', 0, 4, v === 1 ? 7 : 9, v === 1 ? 7 : 9, S, [...rm, ['lamproom']], { shape: v === 1 ? 'rect' : v === 2 ? 'oct' : 'round', grow, windows: 'slit', roof: top === 'crenel' || top === 'flat' || top === 'terrace' ? 'dome' : top });
      rect('keeper house', v === 2 ? -9 : 9, 3, 9, 7, v === 2 ? 2 : 1, v === 2 ? [['living'], ['bedroom']] : [['living']], { roof: long });
      extras.push('stripes');
      break;
    }
    case 'apartments': {
      doorW = 1;
      const flat: RoomKind[] = ['living', 'bedroom'];
      if (v === 0) rect('block', 0, 5, 13, 11, 5, [['hall', 'office'], flat, flat, flat, ['lounge', 'master']], { roof: long, grow: inset(5).map((g, k) => (style.skirt ? (k > 2 ? -1 : 0) : k > 0 ? g : 0)) });
      else if (v === 1) { rect('tall block', -4, 5, 11, 11, 6, [['hall'], flat, flat, flat, flat, ['lounge']], { roof: long === 'mansard' || !isTent(long) ? long : 'hip' }); rect('low block', 6, 7, 11, 13, 3, [['shop'], ['studio', 'studio'], ['studio', 'studio']], { roof: 'terrace', axis: 2 }); }
      else rect('stepped block', 0, 6, 15, 13, 5, [['hall', 'kitchen'], flat, flat, ['lounge', 'bedroom'], ['master']], { grow: [0, 0, 0, -2, -3], roof: long });
      extras.push('balconies');
      break;
    }
    case 'mill': {
      if (v === 0) { rect('mill tower', 0, 4, 9, 9, 4, [['mill'], ['storage'], ['studio'], ['engine']], { shape: 'oct', roof: top === 'flat' || top === 'crenel' ? 'dome' : top, grow: [1, 0, 0, 0] }); extras.push('sails'); }
      else if (v === 1) { rect('engine hall', 0, 5, 15, 11, 2, [['engine']], { voids: [1], roof: long }); rect('chimney tower', 10, 3, 7, 7, 4, [['office'], ['storage'], ['study'], ['lookout']], { roof: top }); extras.push('wheel'); }
      else { rect('mill house', 0, 4, 11, 9, 3, [['mill'], ['storage'], ['bedroom']], { roof: long, grow: jet(3) }); extras.push('wheel'); rect('grain store', -8, 2, 7, 7, 1, [['storage']], { roof: isTent(long) ? long : 'flat' }); }
      break;
    }
  }
  // Skirt roofs and stepped outlines need at least a 7-wide room above, so never shrink small volumes.
  for (const vol of vols) {
    if (Math.min(vol.w, vol.d) < 9 && vol.shape === 'rect') vol.grow = vol.grow.map((g) => Math.max(0, g));
    if (style.skirt && vol.shape === 'rect' && ['flat', 'terrace', 'crenel'].includes(vol.roof)) vol.roof = 'hip';
    if (vol.roof === 'pagoda' && vol.shape !== 'rect') vol.roof = 'cone';
    if (vol.roof === 'hip' && vol.shape !== 'rect') vol.roof = 'cone';
    if (vol.shape !== 'rect' && isTent(vol.roof)) vol.roof = 'cone';
    if ((vol.roof === 'dome' || vol.roof === 'spire') && Math.abs(vol.w - vol.d) > 4) vol.roof = 'hip';
  }
  return { vols, door, doorW, raise: style.stilts && ['barn', 'castle', 'warehouse'].includes(type) ? 1 : style.raise, H: style.H, extras };
}
