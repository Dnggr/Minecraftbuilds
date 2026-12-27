import { useLayoutEffect, useState } from 'preact/hooks';

/** Favourites, progress and ticked-off materials. Kept in this browser only. */
export interface Saved { saved: string[]; step: Record<string, number>; got: Record<string, string[]>; speed: number; /** Show builds with cheap blocks instead of gold, quartz and the like. */ cheap: boolean }
const KEY = 'blockwright', empty = (): Saved => ({ saved: [], step: {}, got: {}, speed: 1, cheap: false });

/** Reads whatever was stored, and keeps only the parts that make sense. */
export function parse(raw: string | null): Saved {
  const out = empty();
  let d: unknown; try { d = JSON.parse(raw ?? ''); } catch { return out; }
  if (!d || typeof d !== 'object') return out;
  const o = d as Record<string, unknown>, strings = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
  out.saved = [...new Set(strings(o.saved))];
  if (o.step && typeof o.step === 'object') for (const [k, v] of Object.entries(o.step)) if (Number.isInteger(v) && (v as number) >= 0) out.step[k] = v as number;
  if (o.got && typeof o.got === 'object') for (const [k, v] of Object.entries(o.got)) { const l = strings(v); if (l.length) out.got[k] = l; }
  if ([0.5, 1, 2, 4].includes(o.speed as number)) out.speed = o.speed as number;
  out.cheap = o.cheap === true;
  return out;
}
const read = () => { try { return parse(localStorage.getItem(KEY)); } catch { return empty(); } };

let state = typeof window === 'undefined' ? empty() : read();
const subs = new Set<() => void>();
export const get = () => state;
function set(next: Partial<Saved>) {
  state = { ...state, ...next };
  // Private windows and full disks refuse to store. The page keeps working from memory.
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* memory only */ }
  subs.forEach((f) => f());
}
export const toggleSaved = (slug: string) => set({ saved: state.saved.includes(slug) ? state.saved.filter((s) => s !== slug) : [slug, ...state.saved] });
export const setStep = (slug: string, step: number) => { if (state.step[slug] !== step) set({ step: { ...state.step, [slug]: step } }); };
export const clearStep = (slug: string) => { const step = { ...state.step }; delete step[slug]; set({ step }); };
export const setCheap = (cheap: boolean) => set({ cheap });
export const setSpeed = (speed: number) => set({ speed });
export function toggleGot(slug: string, id: string) {
  const l = state.got[slug] ?? [], got = { ...state.got, [slug]: l.includes(id) ? l.filter((x) => x !== id) : [...l, id] };
  if (!got[slug].length) delete got[slug];
  set({ got });
}
export function useStore(): Saved {
  const [, bump] = useState(0);
  useLayoutEffect(() => { const f = () => bump((n) => n + 1); subs.add(f); return () => { subs.delete(f); }; }, []);
  return state;
}
if (typeof window !== 'undefined') window.addEventListener('storage', (e) => { if (e.key === KEY || e.key === null) { state = read(); subs.forEach((f) => f()); } });
