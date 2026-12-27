import { CATALOG, type BuildMeta } from './engine/catalog';
import { TYPES } from './engine/plans';
import { STYLES } from './engine/styles';
import { wondersOf } from './engine/wonders';

export interface Query { q: string; style: string; type: string; size: string; level: string; sort: string }
export const BLANK: Query = { q: '', style: '', type: '', size: '', level: '', sort: '' };
const KEYS = Object.keys(BLANK) as (keyof Query)[];
const OK: Partial<Record<keyof Query, string[]>> = { style: [...STYLES.map((s) => s.id), 'mixed'], type: TYPES.map((t) => t.id), size: ['0', '1', '2', '3'], level: ['0', '1', '2', '3'], sort: ['small', 'big', 'easy', 'hard', 'name'] };

export function readQuery(search: string): Query {
  const p = new URLSearchParams(search), out = { ...BLANK };
  for (const k of KEYS) { const v = p.get(k) ?? ''; if (!OK[k] || OK[k]!.includes(v)) out[k] = v.slice(0, 80); }
  return out;
}
export function writeQuery(q: Query): string {
  const p = new URLSearchParams();
  for (const k of KEYS) if (q[k].trim()) p.set(k, q[k]);
  const s = p.toString();
  return s ? `/builds?${s}` : '/builds';
}
/** Words people type that are not in any build's name. */
const ALSO: Record<string, string> = {
  cottage: 'cottage home family farmhouse chalet', house: 'house home mansion', manor: 'mansion estate palace home hall', tower: 'lookout skyscraper', shop: 'store market', tavern: 'inn pub bar restaurant', smithy: 'blacksmith forge workshop',
  library: 'books enchanting school', temple: 'church cathedral shrine chapel', castle: 'fort fortress keep palace', barn: 'farm stable animals', greenhouse: 'garden farm plants conservatory', warehouse: 'storage factory hall',
  lighthouse: 'beacon tower coast', apartments: 'flats skyscraper city homes', mill: 'windmill watermill farm', wonder: 'statue landmark showpiece giant',
};
const STYLE_ALSO: Record<string, string> = { steampunk: 'punk industrial victorian', cyberpunk: 'punk neon futuristic sci-fi', modern: 'contemporary minimalist', brutalist: 'brutalism concrete', japanese: 'asian oriental pagoda', nordic: 'viking norse', desert: 'sandstone arabian', classical: 'greek roman', tropical: 'beach jungle tiki island', fantasy: 'magic wizard fairy', gothic: 'dark vampire spooky', medieval: 'old rustic village' };
const label = (t: string) => TYPES.find((x) => x.id === t)!, sname = (s: string) => STYLES.find((x) => x.id === s)!.name;
const plain = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f']/g, '');
const text = new Map(CATALOG.map((m) => [m.slug, plain([m.name, sname(m.style), label(m.type).label, label(m.type).plural, ALSO[m.type], STYLE_ALSO[m.style], m.mix ? `${sname(m.mix)} ${STYLE_ALSO[m.mix] ?? ''}` : '', m.type === 'wonder' ? wondersOf(m.style)[m.v].words : ''].join(' '))]));

export function find(q: Query): BuildMeta[] {
  const words = plain(q.q).split(/[^a-z0-9-]+/).filter(Boolean);
  const out = CATALOG.filter((m) => (!q.style || m.style === q.style || m.mix === q.style || (q.style === 'mixed' && !!m.mix)) && (!q.type || m.type === q.type) && (!q.size || m.size === +q.size) && (!q.level || m.level === +q.level) && words.every((w) => (' ' + text.get(m.slug)!).includes(' ' + w) || (w.length > 3 && text.get(m.slug)!.includes(w))));
  const by: Record<string, (a: BuildMeta, b: BuildMeta) => number> = { small: (a, b) => a.blocks - b.blocks, big: (a, b) => b.blocks - a.blocks, easy: (a, b) => a.level - b.level || a.blocks - b.blocks, hard: (a, b) => b.level - a.level || b.blocks - a.blocks, name: (a, b) => a.name.localeCompare(b.name) };
  if (by[q.sort]) return out.sort(by[q.sort]);
  // Unsorted lists deal the styles out in turn, so the first screen shows the range.
  if (q.style) return out.sort((a, b) => +(b.type === 'wonder') - +(a.type === 'wonder') || (a.type === 'wonder' && b.type === 'wonder' ? b.blocks - a.blocks : 0));
  const place = new Map<string, number>(), n: Record<string, number> = {};
  for (const m of out) { const i = n[m.style] = (n[m.style] ?? -1) + 1; place.set(m.slug, i * 100 + STYLES.findIndex((s) => s.id === m.style)); }
  // Stride through the types as well: 16 types in steps of 5. The largest wonder of each style opens the list, the rest follow a screen later.
  if (!q.type) for (const m of out) if (m.type === 'wonder') place.set(m.slug, (m.v === 12 ? -100 : (m.v + 1) * 200 - 100) + STYLES.findIndex((x) => x.id === m.style)); else { const s = STYLES.findIndex((x) => x.id === m.style), t = TYPES.findIndex((x) => x.id === m.type); place.set(m.slug, (((t * 13 + s * 3) % 16) + m.v * 16) * 100 + s); }
  return out.sort((a, b) => place.get(a.slug)! - place.get(b.slug)!);
}
