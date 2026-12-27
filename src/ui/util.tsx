import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useState } from 'preact/hooks';
import { CATALOG, LEVELS, type BuildMeta } from '../engine/catalog';
import { TYPES } from '../engine/plans';
import { styleById, styleName } from '../engine/styles';
import { toggleSaved, useStore } from '../store';

export const typeOf = (m: { type: string }) => TYPES.find((t) => t.id === m.type)!;
export const num = (n: number) => n.toLocaleString('en-US');
export const pic = (slug: string, inside = false) => `/renders/${slug}${inside ? '-inside' : ''}.webp`;
export const reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
export const youtube = (...words: string[]) => `https://www.youtube.com/results?search_query=${encodeURIComponent(['minecraft', ...words, 'build'].join(' ').toLowerCase())}`;
export const pinterest = (...words: string[]) => `https://www.pinterest.com/search/pins/?q=${encodeURIComponent(['minecraft', ...words].join(' ').toLowerCase())}`;

// ---- Addresses ----
const listeners = new Set<() => void>();
const ping = () => listeners.forEach((f) => f());
/** Moves the keyboard and screen reader to the heading of what just appeared. */
export function focusTitle(root: ParentNode = document) { const h = root.querySelector<HTMLElement>('main h1, .step h1, .over h1'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } }
const later = (f: () => void) => requestAnimationFrame(() => requestAnimationFrame(f));
export function go(url: string, replace = false) {
  if (replace) history.replaceState(history.state, '', url);
  else { history.replaceState({ ...history.state, y: scrollY }, ''); history.pushState({}, '', url); }
  ping();
  if (!replace) { scrollTo(0, 0); later(() => focusTitle()); }
}
if (typeof window !== 'undefined') {
  history.scrollRestoration = 'manual';
  addEventListener('popstate', () => { const y = history.state?.y ?? 0; ping(); later(() => { scrollTo(0, y); focusTitle(); }); });
  // Changes to history made while a page closes are lost on a reload, so the tab's own storage holds the place.
  const PLACE = 'blockwright-place', here = () => location.pathname + location.search;
  addEventListener('pagehide', () => { try { sessionStorage.setItem(PLACE, JSON.stringify([here(), scrollY])); } catch { /* storage is blocked: start at the top */ } });
  // After a reload, or on the way back from another site: wait until the page is long enough, then return to the same place.
  let y = 0, tries = 0;
  try {
    const [at, was] = JSON.parse(sessionStorage.getItem(PLACE) ?? '[]'), how = (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type;
    if (at === here() && how !== 'navigate') y = Number(was) || 0;
  } catch { /* nothing stored */ }
  const back = () => { if (scrollY > 0) return; if (document.documentElement.scrollHeight >= y + innerHeight || ++tries > 120) scrollTo(0, y); else requestAnimationFrame(back); };
  if (y > 0) later(back);
}
export function useUrl() {
  const read = () => location.pathname + location.search, [url, set] = useState(read);
  // Before the page is shown: on a slow phone the first tap or search would otherwise go unheard.
  useLayoutEffect(() => { const f = () => set(read()); listeners.add(f); return () => { listeners.delete(f); }; }, []);
  return url;
}
interface AProps { href: string; class?: string; style?: Record<string, string>; onClick?: () => void; 'aria-current'?: 'page'; children?: ComponentChildren }
/** A real link that moves between pages without a reload. */
export function A({ href, onClick, ...rest }: AProps) {
  return <a href={href} {...rest} onClick={(e: MouseEvent) => {
    onClick?.();
    if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault(); go(href);
  }} />;
}
export function useTitle(t: string) { useEffect(() => { document.title = t; }, [t]); }

// ---- Shared pieces ----
const PATHS: Record<string, string> = {
  play: 'M5 2h2v1h2v1h2v1h2v2h1v2h-1v2h-2v1H9v1H7v1H5z', pause: 'M3 2h4v12H3zM9 2h4v12H9z', next: 'M3 2h2v1h2v2h2v2h1V2h3v12h-3V9H9v2H7v2H5v1H3z', prev: 'M13 2h-2v1H9v2H7v2H6V2H3v12h3V9h1v2h2v2h2v1h2z',
  heart: 'M3 3h4v1h2V3h4v1h1v1h1v4h-1v1h-1v1h-1v1h-1v1h-1v1H7v-1H6v-1H5v-1H4v-1H3v-1H2V9H1V5h1V4h1z', plus: 'M7 3h2v4h4v2H9v4H7V9H3V7h4z', minus: 'M3 7h10v2H3z', reset: 'M2 2h2v2h1V3h2V2h4v1h2v2h1v6h-1v2h-2v1H6v-1H4v-2h2v1h5v-2h1V6h-1V4H7v1H6v1h2v2H2z',
  left: 'M10 2h2v12h-2v-2H8v-2H6V9H4V7h2V6h2V4h2z', right: 'M6 2H4v12h2v-2h2v-2h2V9h2V7h-2V6H8V4H6z', roof: 'M7 1h2v2h2v2h2v2h2v2H1V7h2V5h2V3h2zM3 11h10v4H3z', search: 'M4 2h6v2h2v6h-1v1h2v2h2v2h-2v-2h-2v-2h-1v1H4v-2H2V4h2zM4 4v6h6V4z', check: 'M13 3h2v3h-2v2h-2v2H9v2H7v1H5v-1H3v-2H1V7h2v2h2v1h2V8h2V6h2V4h2z',
};
export const Icon = ({ n }: { n: string }) => <svg class="ico" viewBox="0 0 16 16" aria-hidden="true" shape-rendering="crispEdges"><path d={PATHS[n]} fill="currentColor" fill-rule="evenodd" /></svg>;

export function SaveButton({ m, wide }: { m: BuildMeta; wide?: boolean }) {
  const on = useStore().saved.includes(m.slug);
  return <button type="button" class={wide ? 'btn quiet save' : 'save'} aria-pressed={on} aria-label={`Save ${m.name}`} title={on ? 'Saved. Press to remove.' : 'Save this build'} onClick={() => toggleSaved(m.slug)}><Icon n="heart" />{wide && <span>{on ? 'Saved' : 'Save'}</span>}</button>;
}
export function Card({ m, note, eager }: { m: BuildMeta; note?: string; eager?: boolean }) {
  const s = styleById(m.style);
  return <article class="card" style={{ '--sky': s.sky }}>
    <A href={`/builds/${m.slug}`} class="card-link">
      <span class="card-pics">
        <img src={pic(m.slug)} width={400} height={300} alt="" loading={eager ? 'eager' : 'lazy'} decoding="async" />
        <img class="inside" src={pic(m.slug, true)} width={400} height={300} alt="" loading="lazy" decoding="async" />
      </span>
      <strong>{m.name}</strong>
      <span class="card-facts">{styleName(m)} {typeOf(m).label.toLowerCase()}, {num(m.blocks)} blocks</span>
      <span class={`level l${m.level}`}>{note ?? LEVELS[m.level]}</span>
    </A>
    <SaveButton m={m} />
  </article>;
}
export const TOTAL = CATALOG.length;
