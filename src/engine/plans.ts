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
  { id: 'cottage', label: 'Country house', plural: 'Country houses' },
  { id: 'house', label: 'Villa', plural: 'Villas' },
  { id: 'manor', label: 'Mansion', plural: 'Mansions' },
  { id: 'tower', label: 'Tower', plural: 'Towers' },
  { id: 'shop', label: 'Shop', plural: 'Shops' },
  { id: 'tavern', label: 'Tavern', plural: 'Taverns' },
  { id: 'smithy', label: 'Workshop', plural: 'Workshops' },
  { id: 'library', label: 'Library', plural: 'Libraries' },
  { id: 'temple', label: 'Temple', plural: 'Temples' },
  { id: 'castle', label: 'Castle', plural: 'Castles' },
  { id: 'barn', label: 'Barn', plural: 'Barns' },
  { id: 'greenhouse', label: 'Greenhouse', plural: 'Greenhouses' },
  { id: 'warehouse', label: 'Storage hall', plural: 'Storage halls' },
  { id: 'lighthouse', label: 'Lighthouse', plural: 'Lighthouses' },
  { id: 'apartments', label: 'Apartment block', plural: 'Apartment blocks' },
  { id: 'mill', label: 'Mill', plural: 'Mills' },
  { id: 'wonder', label: 'Wonder', plural: 'Wonders' },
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

  const flatOr = (k: RoofKind): RoofKind => (isTent(k) ? k : 'flat'), tent = flatOr(long);
  const other = style.roofs[(v + 1) % style.roofs.length], alt = other === 'dome' ? long : other;
  const crown: RoofKind = top === 'flat' || top === 'crenel' || top === 'terrace' ? 'dome' : top;
  const TOWER: RoomKind[] = ['storage', 'study', 'map', 'armory', 'bedroom', 'office', 'library'];
  /** A 7 by 7 tower. The top floor is always a lookout. */
  const tower = (label: string, cx: number, front: number, S: number, o: Partial<Vol> = {}, first = 0) =>
    rect(label, cx, front, 7, 7, S, Array.from({ length: S }, (_, k) => [k === S - 1 ? 'lookout' : TOWER[(k + first) % TOWER.length]]), { shape: v === 1 ? 'rect' : 'round', roof: top, ...o });
  const glass = (label: string, cx: number, front: number, w: number, d: number, room: RoomKind = 'garden', o: Partial<Vol> = {}) =>
    rect(label, cx, front, w, d, 1, [[room]], { windows: 'glass', roof: 'glassgable', ...o });
  const shed = (label: string, cx: number, front: number, w: number, d: number, room: RoomKind = 'workshop') =>
    rect(label, cx, front, w, d, 1, [[room]], { open: true, windows: 'none', roof: isTent(long) ? 'shed' : 'flat' });
  const Y: Partial<Vol> = { axis: 2 };

  // No layout here is a plain box: each one joins several wings of different heights under different roofs.
  switch (type) {
    case 'cottage': {
      if (v === 0) {
        rect('main house', 0, 4, 13, 9, 2, [['living', 'kitchen'], ['bedroom', 'bath']], { grow: inset(2), roof: long });
        rect('front wing', 6 + wob / 2, 8, 7, 9, 2, [['dining'], ['study']], { ...Y, roof: long });
        rect('back wing', -2, -4, 9, 9, 1, [['workshop']], { ...Y, roof: long });
        tower('stair tower', -8, 6, 3, {}, 1);
      } else if (v === 1) {
        rect('main house', 0, 6, 9, 15, 2, [['living', 'dining'], ['master', 'bath']], { grow: jet(2), roof: long, ...Y });
        rect('side wing', 9, 2, 11, 9, 2, [['kitchen'], ['bedroom']], { axis: 1, roof: long });
        tower('corner tower', 7, 6, 3, {}, 1);
        glass('garden room', -7, 3, 7, 9 + wob, 'garden', Y);
      } else {
        rect('main house', 0, 5, 11, 11, 3, [['living'], ['master'], ['study']], { roof: long, grow: jet(3) });
        rect('west wing', -9, 8, 9, 13, 2, [['kitchen', 'dining'], ['bedroom']], { ...Y, roof: alt });
        rect('east wing', 9, 4 + wob / 2, 9, 11, 2, [['library'], ['bedroom']], { ...Y, roof: alt });
        glass('garden room', 0, -5, 11, 7);
      }
      extras.push('porch');
      break;
    }
    case 'house': {
      if (v === 0) {
        rect('main house', 0, 4, 15, 11, 3, [['living', 'dining'], ['bedroom', 'bath'], ['master', 'study']], { grow: inset(3).map((g, k) => (style.skirt ? (k > 1 ? -1 : 0) : g ? 1 : 0)), roof: long });
        rect('west wing', -8, 8, 9, 13, 2, [['kitchen'], ['bedroom']], { ...Y, roof: long });
        rect('east wing', 9, 9, 9, 15, 2, [['lounge', 'office'], ['library']], { ...Y, roof: long });
        glass('garden room', 0, -6, 11, 7);
        tower('corner tower', 14, 11, 4, {}, 1);
      } else if (v === 1) {
        rect('main house', 0, 6, 11, 15, 3, [['living', 'dining'], ['bedroom', 'bath'], ['master']], { grow: jet(3), roof: long, ...Y });
        rect('side wing', 11, 2, 13, 9, 2, [['kitchen', 'stock'], ['bedroom', 'bedroom']], { axis: 1, roof: long });
        tower('corner tower', 8, 7, 4, {}, 1);
        shed('open yard', -9, 2 + wob / 2, 9, 9);
        rect('back wing', -1, -8, 9, 9, 2, [['workshop'], ['study']], { ...Y, roof: tent });
      } else {
        rect('central hall', 0, 3, 13, 11, 3, [['hall'], ['lounge'], ['gallery']], { roof: long });
        rect('west wing', -10, 7, 9, 19, 2, [['kitchen', 'dining'], ['bedroom', 'bath']], { ...Y, roof: alt });
        rect('east wing', 10, 7, 9, 19, 2, [['library', 'office'], ['master', 'bath']], { ...Y, roof: alt });
        rect('back wing', 0, -7, 11, 9, 2, [['workshop'], ['studio']], { ...Y, roof: long });
      }
      extras.push('porch', 'garden');
      break;
    }
    case 'manor': {
      if (v === 0) {
        rect('central hall', 0, 5, 17, 13, 3, [['hall', 'lounge'], ['gallery', 'study'], ['library', 'master']], { roof: long });
        for (const [n, e] of [['west', -1], ['east', 1]] as const) {
          rect(`${n} wing`, 12 * e, 9, 9, 17 + wob, 2, e < 0 ? [['dining', 'kitchen'], ['bedroom', 'bath']] : [['library', 'office'], ['master', 'bath']], { ...Y, roof: long });
          tower(`${n} tower`, 17 * e, 12, 4, {}, e < 0 ? 0 : 2);
        }
        rect('ballroom', 0, -7, 15, 11, 2, [['lounge'], ['gallery']], { roof: alt });
      } else if (v === 1) {
        rect('central hall', 0, 7, 13, 15, 4, [['hall'], ['lounge', 'study'], ['gallery', 'library'], ['master', 'bath']], { roof: long, ...Y });
        for (const [n, e] of [['west', -1], ['east', 1]] as const) {
          rect(`${n} wing`, 12 * e, 4, 13, 11, 3, e < 0 ? [['dining', 'kitchen'], ['bedroom', 'bath'], ['bedroom', 'study']] : [['library', 'office'], ['bedroom', 'bath'], ['studio', 'study']], { roof: long, axis: 1 });
          rect(`${n} pavilion`, 21 * e, 8, 9, 15 + wob, 2, e < 0 ? [['bar'], ['bedroom']] : [['chapel'], ['master']], { ...Y, roof: alt });
        }
        glass('winter garden', 0, -7, 13, 9);
      } else {
        rect('central hall', 0, 5, 15, 11, 3, [['hall'], ['lounge', 'study'], ['gallery', 'library']], { roof: long });
        for (const [n, e] of [['west', -1], ['east', 1]] as const) {
          rect(`${n} range`, 11 * e, 8, 9, 27, 2, e < 0 ? [['dining', 'kitchen'], ['bedroom', 'bedroom']] : [['library', 'office'], ['master', 'bath']], { ...Y, roof: alt });
          tower(`${n} tower`, 16 * e, 11, 4, {}, e < 0 ? 0 : 2);
        }
        rect('back range', 0, -13, 15, 9, 2, [['workshop', 'stock'], ['barracks', 'studio']], { roof: alt });
      }
      extras.push('porch', 'garden');
      break;
    }
    case 'tower': {
      if (v === 0) {
        rect('tower', 0, 4, 9, 9, 7, [['hall'], ['storage'], ['kitchen'], ['bedroom'], ['study'], ['map'], ['lookout']], { grow: [0, 0, 0, 0, 0, 0, 1], roof: top });
        rect('gate hall', 9, 3, 11, 9, 2, [['barracks'], ['bedroom']], { roof: long });
        tower('stair tower', -7, 4, 5, { grow: [0, 0, 0, 0, 0] }, 1);
        rect('store', 0, -4, 9, 7, 2, [['armory'], ['library']], { roof: tent });
      } else if (v === 1) {
        rect('tower', 0, 5, 11, 11, 6, [['hall'], ['kitchen'], ['library'], ['bedroom'], ['study'], ['lookout']], { shape: 'round', grow: [1, 0, 0, 0, 0, 1], roof: top });
        rect('west hall', -10, 3, 11, 9, 2, [['barracks'], ['armory']], { roof: long }); rect('east hall', 10, 3, 11, 9, 2, [['dining'], ['workshop']], { roof: long });
        tower('back tower', 0, -5, 4, {}, 2);
      } else {
        rect('tower', 0, 5, 11, 11, 7, [['hall'], ['armory'], ['barracks'], ['dining'], ['study'], ['bedroom'], ['lookout']], { grow: [1, 1, 0, 0, 0, -1, -1], roof: top });
        tower('west turret', -9, 6, 4, {}, 0); tower('east turret', 9, 6, 3, {}, 2);
        rect('back hall', 0, -5, 13, 9, 2, [['kitchen', 'stock'], ['library']], { roof: long });
      }
      break;
    }
    case 'shop': {
      extras.push('awning', 'signboard');
      if (v === 0) {
        rect('shop', 0, 4, 13, 11, 3, [['shop'], ['stock', 'office'], ['living', 'bedroom']], { windows: 'shopfront', grow: inset(3).map((g, k) => (style.skirt ? (k > 1 ? -1 : 0) : g ? 1 : 0)), roof: long });
        rect('side shop', 10, 3, 9, 11, 2, [['shop'], ['studio']], { windows: 'shopfront', roof: long, ...Y });
        tower('corner tower', -9, 6, 4, {}, 1);
        rect('store room', 0, -6, 11, 7, 1, [['storage']], { roof: tent });
      } else if (v === 1) {
        rect('shop', 0, 5, 9, 15, 4, [['shop', 'stock'], ['office', 'study'], ['living', 'kitchen'], ['bedroom']], { windows: 'shopfront', grow: jet(4), roof: long, ...Y });
        rect('second house', 8, 5, 9, 13, 3, [['shop'], ['studio'], ['bedroom']], { windows: 'shopfront', grow: jet(3), roof: alt, ...Y });
        rect('third house', -8, 4, 9, 11, 2, [['shop'], ['studio']], { windows: 'shopfront', roof: long, ...Y });
        shed('loading yard', 8, -7, 9, 7, 'storage');
      } else {
        rect('market hall', 0, 5, 17, 11, 2, [['shop', 'stock'], ['gallery', 'office']], { windows: 'shopfront', roof: long });
        tower('west tower', -11, 7, 4, {}, 1); tower('east tower', 11, 7, 3, {}, 4);
        rect('back shop', -4, -5, 9, 9, 2, [['stock'], ['bedroom']], { ...Y, roof: tent }); glass('flower shop', 5, -5, 9, 7, 'garden');
      }
      break;
    }
    case 'tavern': {
      extras.push('signboard', 'porch');
      if (v === 0) {
        rect('main hall', 0, 5, 17, 11, 3, [['bar'], ['bedroom', 'bedroom'], ['master', 'bath']], { grow: inset(3).map((g, k) => (style.skirt ? (k > 1 ? -1 : 0) : g ? 1 : 0)), roof: long });
        rect('kitchen', 12, 3, 9, 11, 2, [['kitchen'], ['studio']], { roof: long, ...Y });
        shed('stable', -13, 3, 11, 9, 'stable');
        rect('dining room', 0, -5, 13, 9, 2, [['dining'], ['lounge']], { roof: tent });
      } else if (v === 1) {
        rect('main hall', 0, 7, 15, 15, 3, [['bar'], ['dining', 'lounge'], ['bedroom', 'bedroom']], { grow: jet(3), roof: long, ...Y });
        rect('west wing', -11, 3, 9, 11, 2, [['kitchen'], ['bedroom']], { roof: alt, ...Y }); rect('east wing', 11, 3, 9, 11, 2, [['brewery'], ['bedroom']], { roof: alt, ...Y });
        tower('stair tower', 9, 8, 4, {}, 1);
      } else {
        rect('main hall', 0, 4, 19, 11, 2, [['bar', 'kitchen'], ['bedroom', 'master']], { roof: long });
        tower('stair tower', -12, 6, 4, {}, 0);
        rect('guest wing', 9, 10, 9, 15, 3, [['dining'], ['bedroom', 'bath'], ['bedroom', 'study']], { roof: alt, ...Y });
        rect('brew house', -3, -6, 11, 9, 2, [['brewery'], ['storage']], { roof: tent });
      }
      break;
    }
    case 'smithy': {
      extras.push('bigchimney');
      if (v === 0) {
        rect('workshop', 0, 4, 11, 11, 2, [['forge'], ['workshop']], { roof: long, grow: jet(2) });
        shed('open yard', 10, 4, 11, 9);
        rect('house', -9, 6, 9, 11, 2, [['living'], ['bedroom']], { roof: alt, ...Y });
        tower('ore store', 1, -5, 3, {}, 0);
      } else if (v === 1) {
        rect('workshop', 0, 5, 11, 13, 3, [['forge'], ['workshop', 'office'], ['studio']], { roof: long, grow: jet(3), ...Y });
        shed('west yard', -10, 4, 11, 9); rect('store', 9, 3, 9, 9, 2, [['storage'], ['bedroom']], { roof: long, axis: 1 });
        tower('lift tower', 8, 7, 4, {}, 0);
      } else {
        rect('workshop', 0, 4, 13, 11, 2, [['forge'], ['workshop', 'armory']], { roof: long });
        shed('open yard', -11, 4, 11, 11);
        tower('store tower', 9, 6, 4, {}, 0);
        rect('engine room', 1, -6, 13, 9, 2, [['engine'], ['studio', 'bedroom']], { roof: alt });
      }
      break;
    }
    case 'library': {
      if (v === 0) {
        rect('reading hall', 0, 8, 13, 19, 2, [['library'], ['library', 'gallery']], { ...Y, roof: long, grow: inset(2) });
        rect('west aisle', -9, 5, 7, 15, 1, [['library']], { ...Y, roof: tent }); rect('east aisle', 9, 5, 7, 15, 1, [['study', 'map']], { ...Y, roof: tent });
        tower('west tower', -9, 11, 4, {}, 1); tower('east tower', 9, 11, 4, {}, 2);
      } else if (v === 1) {
        rect('library', 0, 6, 17, 13, 3, [['library'], ['library', 'map'], ['study', 'gallery']], { roof: long });
        rect('west wing', -13, 4, 11, 9, 2, [['library'], ['office']], { roof: long }); rect('east wing', 13, 4, 11, 9, 2, [['lab'], ['study']], { roof: long });
        tower('clock tower', 0, -6, 6, { roof: top }, 1);
        extras.push('porch');
      } else {
        rect('rotunda', 0, 7, 15, 15, 3, [['library'], ['gallery'], ['map']], { shape: 'round', roof: top === 'crenel' || top === 'flat' ? 'glassdome' : top });
        rect('west stacks', -12, 4, 11, 9, 2, [['library'], ['study']], { roof: long }); rect('east stacks', 12, 4, 11, 9, 2, [['library'], ['office']], { roof: long });
        rect('north stacks', 0, -7, 9, 11, 2, [['library'], ['lab']], { ...Y, roof: long });
        tower('west turret', -18, 6, 3, {}, 1); tower('east turret', 18, 6, 3, {}, 2);
      }
      break;
    }
    case 'temple': {
      const nave = isTent(long) || long === 'pagoda' || long === 'hip' ? long : v === 1 ? 'dome' : long;
      if (v === 0) {
        door = 1;
        rect('nave', 0, 4, 13, 23, 2, [['chapel']], { ...Y, voids: [1], roof: nave });
        rect('front tower', 0, 10, 7, 7, 6, [['vestry'], ['study'], ['storage'], ['library'], ['map'], ['lookout']], { roof: top });
        rect('west aisle', -9, 2, 7, 17, 1, [['study', 'vestry']], { ...Y, roof: tent }); rect('east aisle', 9, 2, 7, 17, 1, [['library', 'vestry']], { ...Y, roof: tent });
        tower('west turret', -9, 8, 3, {}, 1); tower('east turret', 9, 8, 3, {}, 2);
      } else if (v === 1) {
        rect('great hall', 0, 8, 17, 19, 2, [['chapel']], { voids: [1], roof: nave, ...Y });
        tower('west tower', -11, 10, 5, {}, 0); tower('east tower', 11, 10, 5, {}, 2);
        rect('west chapel', -12, 2, 9, 9, 1, [['vestry']], { roof: tent }); rect('east chapel', 12, 2, 9, 9, 1, [['study']], { roof: tent });
        rect('sanctuary', 0, -10, 11, 9, 2, [['library'], ['gallery']], { roof: alt });
        extras.push('porch');
      } else {
        rect('sanctuary', 0, 7, 15, 15, 2, [['chapel']], { shape: 'oct', voids: [1], roof: crown });
        rect('west arm', -12, 4, 11, 9, 1, [['vestry']], { roof: tent }); rect('east arm', 12, 4, 11, 9, 1, [['study']], { roof: tent });
        rect('north arm', 0, -7, 9, 11, 2, [['library'], ['gallery']], { ...Y, roof: tent });
        tower('west tower', -19, 6, 5, {}, 0); tower('east tower', 19, 6, 5, {}, 2);
      }
      extras.push('bell', 'garden');
      break;
    }
    case 'castle': {
      const round = v !== 1;
      const K = v === 2 ? 21 : 19, D = v === 1 ? 15 : 17, S = v === 2 ? 2 : 3;
      const roof: RoofKind = v === 2 && (isTent(long) || long === 'pagoda' || long === 'hip') ? long : style.skirt ? 'pagoda' : style.modern ? 'terrace' : 'crenel';
      const tr: RoofKind = v === 1 ? (style.skirt ? 'pagoda' : 'crenel') : top;
      rect('keep', 0, 7, K, D, S, S === 3 ? [['throne'], ['dining', 'armory'], ['master', 'library']] : [['throne'], ['barracks', 'master']], { roof });
      const n = v === 0 ? 5 : 4, hx = (K >> 1) + 1, back = 7 - D + 1 + 3, w = v === 0 ? 9 : 7;
      const t: RoomKind[][] = [['armory'], ['barracks'], ['storage'], ['study'], ['lookout']];
      const g = Array.from({ length: 6 }, (_, k) => k);
      for (const [nm, cx, f, m] of [['front-left tower', -hx, 9, n], ['front-right tower', hx, 9, n], ['back-left tower', -hx, back, n], ['back-right tower', hx, back, n + 1]] as const)
        rect(nm, cx, f, w, w, m, [...t.slice(0, m - 1), ['lookout']], { shape: round ? 'round' : 'rect', windows: 'slit', roof: tr, grow: g.slice(0, m).map((k) => (tr === 'crenel' && k === m - 1 ? 1 : 0)) });
      rect('great hall', 0, 7 - D + 1, 13, 11, 2, [['dining'], ['gallery', 'study']], { roof: isTent(long) ? long : roof });
      extras.push('gate', 'curtain');
      break;
    }
    case 'barn': {
      if (v === 0) {
        rect('barn', 0, 7, 13, 19, 2, [['stable'], ['hayloft']], { ...Y, roof: long });
        for (const [l, z] of [['front silo', 5], ['back silo', -2]] as const) rect(l, 10, z, 7, 7, z > 0 ? 4 : 3, [['storage'], ['storage'], ['storage'], ['lookout']].slice(z > 0 ? 0 : 1) as RoomKind[][], { shape: 'round', roof: crown, windows: 'slit' });
        rect('farmhouse', -11, 5, 11, 9, 2, [['living', 'kitchen'], ['bedroom', 'bath']], { roof: alt });
      } else if (v === 1) {
        rect('barn', 0, 8, 13, 21, 2, [['stable'], ['hayloft']], { ...Y, roof: long });
        rect('cross barn', 11, 3, 13, 11, 2, [['stable'], ['hayloft']], { roof: long, axis: 1 });
        tower('feed tower', 9, 9, 4, {}, 0); shed('milking shed', -10, 5, 9, 15, 'stable');
      } else {
        rect('barn', 0, 7, 15, 17, 2, [['stable'], ['hayloft']], { ...Y, roof: long, voids: [1] });
        rect('tack room', -11, 5, 9, 13, 2, [['workshop'], ['bedroom']], { ...Y, roof: alt });
        rect('milking shed', 12, 4, 11, 13, 1, [['stable']], { open: true, windows: 'none', roof: isTent(long) ? 'shed' : 'flat', ...Y });
        rect('silo', -9, -6, 7, 7, 4, [['storage'], ['storage'], ['storage'], ['lookout']], { shape: 'round', roof: crown, windows: 'slit' });
        rect('grain store', 2, -9, 11, 7, 2, [['storage'], ['hayloft']], { roof: tent });
      }
      extras.push('field');
      break;
    }
    case 'greenhouse': {
      if (v === 0) {
        glass('glasshouse', 0, 8, 11, 19, 'garden', Y); glass('west house', -11, 4, 13, 9); glass('east house', 11, 4, 13, 9, 'lab');
        rect('potting house', 0, -10, 11, 9, 2, [['workshop'], ['study']], { roof: long }); tower('water tower', -8, -7, 4, {}, 0);
      } else if (v === 1) {
        rect('palm house', 0, 7, 13, 15, 2, [['garden']], { ...Y, windows: 'glass', roof: 'glassbarrel', voids: [1] });
        glass('west wing', -11, 4, 11, 9); glass('east wing', 11, 4, 11, 9, 'lab');
        rect('west pavilion', -19, 6, 9, 11, 2, [['shop'], ['office']], { ...Y, roof: long }); rect('east pavilion', 19, 6, 9, 11, 2, [['workshop'], ['studio']], { ...Y, roof: long });
      } else {
        rect('dome', 0, 8, 17, 17, 1, [['garden']], { shape: 'round', windows: 'glass', roof: 'glassdome' });
        rect('entrance', 0, 12, 7, 7, 2, [['shop'], ['office']], { roof: tent, ...Y }); door = 1;
        glass('west wing', -13, 4, 13, 9); glass('east wing', 13, 4, 13, 9);
        rect('north house', 0, -8, 11, 9, 2, [['lab'], ['library']], { roof: long });
      }
      extras.push('garden');
      break;
    }
    case 'warehouse': {
      const roof: RoofKind = style.skirt ? long : v === 0 ? long : v === 1 ? 'barrel' : isTent(long) ? 'low' : 'terrace';
      if (v === 0) {
        rect('storage hall', 0, 6, 19, 15, 2, [['storage'], ['storage']], { roof, voids: [1] });
        rect('north hall', 0, -8, 19, 9, 2, [['storage', 'stock'], ['storage', 'workshop']], { roof });
        rect('office', 13, 5, 9, 11, 3, [['office'], ['study'], ['bedroom']], { roof: long, ...Y }); shed('loading shed', -14, 5, 11, 11, 'storage');
      } else if (v === 1) {
        rect('storage hall', 0, 7, 13, 21, 2, [['storage'], ['storage', 'stock']], { roof, ...Y });
        rect('west hall', -12, 5, 13, 17, 2, [['storage'], ['workshop']], { roof, ...Y });
        rect('office', 10, 4, 9, 11, 3, [['office'], ['map'], ['bedroom']], { roof: long, ...Y }); tower('crane tower', 9, -6, 5, {}, 0);
      } else {
        rect('storage hall', 0, 6, 19, 13, 2, [['storage'], ['storage']], { roof, voids: [1] });
        rect('west hall', -13, 9, 9, 17, 2, [['storage'], ['storage', 'office']], { roof: long, ...Y }); rect('east hall', 13, 9, 9, 17, 2, [['workshop'], ['barracks', 'kitchen']], { roof: long, ...Y });
        tower('watch tower', 0, -6, 5, {}, 0);
      }
      extras.push('dock');
      break;
    }
    case 'lighthouse': {
      const S = 7, lamp = S - 1;
      const grow = v === 1 ? [2, 2, 1, 1, 0, 0, 0] : v === 2 ? [1, 1, 1, 0, 0, 0, -1] : [1, 1, 1, 0, 0, 0, 0];
      const rm = (['storage', 'kitchen', 'bedroom', 'map', 'study', 'library'] as RoomKind[]).slice(0, lamp).map((q) => [q]);
      rect('tower', 0, 4, v === 1 ? 7 : 9, v === 1 ? 7 : 9, S, [...rm, ['lamproom']], { shape: v === 1 ? 'rect' : v === 2 ? 'oct' : 'round', grow, windows: 'slit', roof: crown });
      const e = v === 2 ? -1 : 1;
      rect('keeper house', 11 * e, 4, 13, 9, 2, [['living', 'kitchen'], ['bedroom', 'bath']], { roof: long });
      rect('store', 15 * e, 8, 7, 9, 1, [['storage']], { ...Y, roof: tent });
      rect('boat house', -10 * e, 3, 11, 9, v === 0 ? 1 : 2, v === 0 ? [['workshop']] : [['workshop'], ['studio']], { roof: alt });
      rect('oil store', 0, v === 1 ? -4 : -5, 9, 7, 1, [['storage']], { roof: tent });
      extras.push('stripes');
      break;
    }
    case 'apartments': {
      const flat: RoomKind[] = ['living', 'bedroom'], flat2: RoomKind[] = ['studio', 'bath'];
      if (v === 0) {
        rect('main block', 0, 5, 15, 13, 6, [['hall', 'office'], flat, flat, flat, flat, ['lounge', 'master']], { roof: long, grow: inset(6).map((g, k) => (style.skirt ? (k > 3 ? -1 : 0) : k > 0 && g ? 1 : 0)) });
        rect('west block', -12, 7, 11, 13, 4, [['shop'], flat2, flat2, ['studio']], { roof: alt, ...Y }); rect('east block', 12, 7, 11, 13, 3, [['bar'], flat2, flat2], { roof: alt, ...Y });
      } else if (v === 1) {
        rect('tall block', -5, 5, 13, 13, 7, [['hall'], flat, flat, flat, flat, flat, ['lounge']], { roof: long === 'mansard' || !isTent(long) ? long : 'hip' });
        rect('low block', 6, 8, 11, 17, 4, [['shop'], ['studio', 'studio'], ['studio', 'studio'], ['lounge']], { roof: 'terrace', ...Y });
        rect('corner block', 14, 4, 9, 11, 3, [['bar'], ['studio'], ['bedroom']], { roof: alt, ...Y }); tower('stair tower', -14, 6, 5, {}, 1);
      } else {
        rect('stepped block', 0, 6, 17, 15, 6, [['hall', 'kitchen'], flat, flat, flat, ['lounge', 'bedroom'], ['master']], { grow: [0, 0, 0, 0, -2, -3], roof: long });
        rect('west block', -13, 4, 11, 11, 3, [['shop'], flat2, flat2], { roof: 'terrace' }); rect('east block', 13, 4, 11, 11, 4, [['office'], flat2, flat2, ['studio']], { roof: 'terrace' });
        rect('back block', 0, -8, 13, 9, 3, [['workshop'], flat2, flat2], { roof: tent });
      }
      extras.push('balconies');
      break;
    }
    case 'mill': {
      if (v === 0) {
        rect('mill tower', 0, 5, 11, 11, 5, [['mill'], ['storage'], ['studio'], ['study'], ['engine']], { shape: 'oct', roof: crown, grow: [1, 1, 0, 0, 0] });
        rect('miller house', 11, 3, 11, 9, 2, [['living', 'kitchen'], ['bedroom']], { roof: long }); rect('grain store', -11, 3, 11, 9, 2, [['storage'], ['hayloft']], { roof: long });
        rect('bakery', 0, -6, 11, 9, 1, [['kitchen']], { roof: tent });
        extras.push('sails');
      } else if (v === 1) {
        rect('engine hall', 0, 6, 17, 13, 2, [['engine']], { voids: [1], roof: long });
        tower('chimney tower', 11, 6, 6, {}, 5); rect('back hall', 0, -6, 15, 9, 2, [['mill', 'storage'], ['workshop', 'office']], { roof: long });
        extras.push('wheel');
      } else {
        rect('mill house', 0, 4, 13, 11, 4, [['mill'], ['storage', 'workshop'], ['living', 'kitchen'], ['bedroom', 'study']], { roof: long, grow: jet(4) });
        extras.push('wheel');
        rect('grain store', -10, 3, 9, 9, 2, [['storage'], ['hayloft']], { roof: tent });
        rect('back wing', 0, -6, 11, 9, 2, [['engine'], ['studio']], { ...Y, roof: long }); tower('lift tower', -8, 6, 4, {}, 0);
      }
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
