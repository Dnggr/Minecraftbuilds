import { useEffect, useRef, useState } from 'preact/hooks';
import { LEVELS, SIZES } from '../engine/catalog';
import { TYPES } from '../engine/plans';
import { STYLES, styleById, inText } from '../engine/styles';
import { BLANK, find, readQuery, writeQuery, type Query } from '../search';
import { A, Card, Icon, go, num, pinterest, useTitle } from './util';

const PAGE = 48, shownFor = new Map<string, number>();
export function Library({ url }: { url: string }) {
  const q = readQuery(url.split('?')[1] ?? ''), list = find(q), key = writeQuery(q);
  const [n, setN] = useState(shownFor.get(key) ?? (typeof history === 'undefined' ? PAGE : history.state?.shown ?? PAGE)), last = useRef(key);
  if (last.current !== key) { last.current = key; const k = shownFor.get(key) ?? PAGE; if (k !== n) setN(k); }
  const [text, setText] = useState(q.q);
  useEffect(() => { if (q.q !== text.trim()) setText(q.q); }, [q.q]);
  const set = (part: Partial<Query>) => go(writeQuery({ ...q, ...part }), true);
  const mixed = q.style === 'mixed', st = q.style && !mixed ? styleById(q.style) : null, ty = TYPES.find((t) => t.id === q.type);
  const heading = mixed ? 'Two styles in one house' : st || ty ? `${st ? st.name + ' ' : ''}${ty ? (st ? ty.plural.toLowerCase() : ty.plural) : 'builds'}` : 'All builds';
  useTitle(`${heading} | Blockwright`);
  const more = () => { const k = n + PAGE; shownFor.set(key, k); history.replaceState({ ...history.state, shown: k }, ''); setN(k); };
  const pick = (label: string, k: keyof Query, all: string, opts: [string, string][]) => <label class="pick"><span>{label}</span><select value={q[k]} onChange={(e) => set({ [k]: e.currentTarget.value })}><option value="">{all}</option>{opts.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>;
  const filtered = !!(q.q || q.style || q.type || q.size || q.level);
  return <main id="main" class="wrap library">
    <h1>{heading}</h1>
    {mixed && <p class="lede">Timber with copper gears, church walls with neon, concrete with jungle. Each of these houses takes its shape from one style and its details from another.</p>}
    {st && <p class="lede">{st.blurb} <a href={pinterest(st.name, ty?.label ?? 'build')} target="_blank" rel="noopener">Find {inText(st)} ideas on Pinterest</a></p>}
    <form class="filters" role="search" onSubmit={(e) => { e.preventDefault(); set({ q: text }); }}>
      <label class="find"><span>Search</span><Icon n="search" /><input type="search" value={text} placeholder="Try church, skyscraper or viking" maxLength={80} onInput={(e) => { setText(e.currentTarget.value); set({ q: e.currentTarget.value }); }} /></label>
      {pick('Style', 'style', 'Any style', [['mixed', 'Mixed styles'], ...STYLES.map((s): [string, string] => [s.id, s.name])])}
      {pick('Building', 'type', 'Any building', TYPES.map((t) => [t.id, t.label]))}
      {pick('Size', 'size', 'Any size', SIZES.map((s, i) => [String(i), s]))}
      {pick('Level', 'level', 'Any level', LEVELS.map((s, i) => [String(i), s]))}
      {pick('Order', 'sort', 'Mixed', [['small', 'Fewest blocks'], ['big', 'Most blocks'], ['easy', 'Easiest first'], ['hard', 'Hardest first'], ['name', 'Name']])}
    </form>
    <p class="count" role="status">{list.length ? `${num(list.length)} ${list.length === 1 ? 'build' : 'builds'}` : 'No builds match'}{filtered && <button type="button" onClick={() => { setText(''); go(writeQuery({ ...BLANK, sort: q.sort }), true); }}>Clear filters</button>}</p>
    {list.length ? <div class="cards">{list.slice(0, n).map((m, i) => <Card key={m.slug} m={m} eager={i < 8} />)}</div>
      : <div class="empty"><p>Nothing here fits {q.q ? <>“{q.q}”</> : 'those filters'}{q.q && (q.style || q.type || q.size || q.level) ? ' with those filters' : ''}. Try a plainer word such as house, tower or farm, or clear the filters and look around.</p><A href="/builds" class="btn" onClick={() => setText('')}>Show all builds</A></div>}
    {list.length > n && <button type="button" class="btn quiet more" onClick={more}>Show {Math.min(PAGE, list.length - n)} more</button>}
  </main>;
}
