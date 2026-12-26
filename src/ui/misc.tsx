import { findBuild, type BuildMeta } from '../engine/catalog';
import { useStore } from '../store';
import { A, Card, TOTAL, useTitle } from './util';

export function NotFound({ what = 'page' }: { what?: 'page' | 'build' }) {
  useTitle('Not found | Blockwright');
  return <main id="main" class="wrap lost"><h1>There is no {what} at this address</h1><p class="lede">The link may be mistyped or out of date. All {TOTAL} builds are in the library.</p><div class="row"><A href="/builds" class="btn">Browse all builds</A><A href="/" class="btn quiet">Go to the front page</A></div></main>;
}
export function SavedPage() {
  useTitle('Saved builds | Blockwright');
  const st = useStore(), real = (l: string[]) => l.map(findBuild).filter((m): m is BuildMeta => !!m);
  const going = real(Object.keys(st.step).reverse()).filter((m) => st.step[m.slug] <= m.steps), done = real(Object.keys(st.step)).filter((m) => st.step[m.slug] > m.steps), saved = real(st.saved);
  return <main id="main" class="wrap">
    <h1>Saved builds</h1>
    <p class="lede">Kept in this browser on this device. Clearing your browser data removes them.</p>
    {!saved.length && !going.length && !done.length && <div class="empty"><p>Nothing saved yet. Press the heart on any build to keep it here. Builds you have started show up here too, at the step you left.</p><A href="/builds" class="btn">Browse all builds</A></div>}
    {going.length > 0 && <><h2>Under construction</h2><div class="cards">{going.map((m) => <Card key={m.slug} m={m} note={`Step ${st.step[m.slug]} of ${m.steps}`} />)}</div></>}
    {saved.length > 0 && <><h2>Saved</h2><div class="cards">{saved.map((m) => <Card key={m.slug} m={m} />)}</div></>}
    {done.length > 0 && <><h2>Finished</h2><div class="cards">{done.map((m) => <Card key={m.slug} m={m} />)}</div></>}
  </main>;
}
