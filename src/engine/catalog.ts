import { thrifty } from './survival';
import rows from '../data/catalog.json';
import { generate, type Build } from './generate';
import type { TypeId } from './styles';

export interface BuildMeta {
  slug: string; name: string; style: string; /** The second style of a mixed house. */ mix?: string; type: TypeId; v: number; seed: number; w: number; h: number; d: number;
  blocks: number; steps: number; kinds: number; rooms: number; floors: number; level: number; size: number;
}
export const CATALOG = rows as BuildMeta[];
const bySlug = new Map(CATALOG.map((m) => [m.slug, m]));
export const findBuild = (slug: string) => bySlug.get(slug);
export const LEVELS = ['Skilled', 'Advanced', 'Expert', 'Master'];
export const SIZES = ['Medium', 'Large', 'Huge', 'Colossal'];
const idOf = (m: BuildMeta) => ({ style: m.style, type: m.type, v: m.v, seed: m.seed });
let helper: Worker | null | undefined, asked = 0;
const waiting = new Map<number, { done: (b: Build) => void; m: BuildMeta; cheap: boolean }>(), recent = new Map<string, Build>();
const make = (m: BuildMeta, cheap: boolean) => (cheap ? thrifty(generate(idOf(m))) : generate(idOf(m)));
/** Where a worker cannot run, the page does the work itself and only pauses for a moment. */
const alone = () => { console.warn('Build worker stopped, so the page takes over'); helper = null; for (const { done, m, cheap } of waiting.values()) done(make(m, cheap)); waiting.clear(); };
/** `cheap` swaps gold, quartz and other costly blocks for easy ones. */
export function loadBuild(m: BuildMeta, cheap = false): Promise<Build> {
  const name = m.slug + (cheap ? '+' : ''), had = recent.get(name); if (had) return Promise.resolve(had);
  if (helper === undefined) try {
    helper = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }); helper.onerror = alone;
    helper.onmessage = (e: MessageEvent<{ n: number; build?: Build; error?: string }>) => { const w = waiting.get(e.data.n); if (!w) return; waiting.delete(e.data.n); if (e.data.error) console.warn('Build worker failed:', e.data.error); w.done(e.data.build ?? make(w.m, w.cheap)); };
  } catch { helper = null; }
  return new Promise<Build>((done) => { if (!helper) return done(make(m, cheap)); const n = ++asked; waiting.set(n, { done, m, cheap }); helper.postMessage({ n, id: idOf(m), cheap }); })
    .then((b) => { if (recent.size > 3) recent.delete(recent.keys().next().value!); recent.set(name, b); return b; });
}
const named = (slug: string) => { const m = bySlug.get(slug); if (!m) throw new Error(`No build called ${slug}`); return m; };
/** Builds itself at the top of the front page. */
export const HERO = named('medieval-dragonfall-keep');
/** The wonders on the front page. The first is shown large. */
export const SHOWCASE = ['steampunk-the-walking-tea-house', 'fantasy-the-lantern-tree-house', 'desert-the-cactus-house', 'classical-the-brass-rotunda', 'nordic-the-frost-forge', 'gothic-the-raven-conservatory', 'medieval-the-upturned-ship', 'japanese-the-blossom-cliff-house', 'modern-the-black-gables'].map(named);
/** Picked by eye from the contact sheets, one per style. */
export const FEATURED = (['medieval/manor/1', 'japanese/castle/1', 'steampunk/library/2', 'modern/house/0', 'fantasy/castle/0', 'cyberpunk/apartments/0', 'brutalist/library/2', 'nordic/temple/2', 'desert/library/2', 'gothic/temple/1', 'classical/temple/2', 'tropical/manor/0'])
  .map((k) => { const [s, t, v] = k.split('/'); return CATALOG.find((m) => m.style === s && m.type === t && m.v === +v)!; });
