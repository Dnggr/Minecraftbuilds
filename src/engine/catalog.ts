import rows from '../data/catalog.json';
import { generate, type Build } from './generate';
import type { TypeId } from './styles';

export interface BuildMeta {
  slug: string; name: string; style: string; type: TypeId; v: number; seed: number; w: number; h: number; d: number;
  blocks: number; steps: number; kinds: number; rooms: number; floors: number; level: number; size: number;
}
export const CATALOG = rows as BuildMeta[];
const bySlug = new Map(CATALOG.map((m) => [m.slug, m]));
export const findBuild = (slug: string) => bySlug.get(slug);
export const LEVELS = ['Skilled', 'Advanced', 'Expert', 'Master'];
export const SIZES = ['Medium', 'Large', 'Huge', 'Colossal'];
export const loadBuild = (m: BuildMeta): Build => generate({ style: m.style, type: m.type, v: m.v, seed: m.seed });
const named = (slug: string) => { const m = bySlug.get(slug); if (!m) throw new Error(`No build called ${slug}`); return m; };
/** Builds itself at the top of the front page. */
export const HERO = named('medieval-dragonfall-keep');
/** The wonders on the front page. The first is shown large. */
export const SHOWCASE = ['fantasy-ember-phoenix', 'japanese-the-great-wave', 'cyberpunk-titan-mech', 'tropical-nautilus-palace', 'steampunk-clockwork-elephant', 'gothic-the-reaper', 'desert-genie-of-the-lamp', 'medieval-crimson-galleon', 'fantasy-skyhold'].map(named);
/** Picked by eye from the contact sheets, one per style. */
export const FEATURED = (['medieval/manor/1', 'japanese/castle/1', 'steampunk/library/2', 'modern/house/0', 'fantasy/castle/0', 'cyberpunk/apartments/0', 'brutalist/library/2', 'nordic/temple/2', 'desert/library/2', 'gothic/temple/1', 'classical/temple/2', 'tropical/manor/0'])
  .map((k) => { const [s, t, v] = k.split('/'); return CATALOG.find((m) => m.style === s && m.type === t && m.v === +v)!; });
