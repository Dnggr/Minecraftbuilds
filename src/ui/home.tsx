import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { CATALOG, FEATURED, HERO, SHOWCASE, loadBuild } from '../engine/catalog';
import { TYPES } from '../engine/plans';
import { STYLES, styleById } from '../engine/styles';
import { Player } from '../player';
import { Stage, useBuild } from './stage';
import { A, Card, TOTAL, num, reduced, pic, typeOf, useTitle } from './util';

const SHOWN = FEATURED[1], WONDERS = CATALOG.filter((m) => m.type === 'wonder').length;
/** The four pictures in "How a build goes" are renders of this build at these moments. */
const MOMENTS = [
  ['foundation', 'Lay the foundation', 'Copy the outline from the layer grid. Every wall depends on this one layer.'],
  ['walls', 'Raise the walls', 'Posts first, then the fill between them, one floor at a time.'],
  ['outside', 'Close the roof', 'Rows of stairs climb to the ridge. Window trim, chimneys and the garden follow.'],
  ['inside', 'Move in', 'The roof lifts away. Lay floors, split the rooms, then furnish and light each one.'],
];

export function Home() {
  useTitle(`Blockwright: ${TOTAL} Minecraft builds, step by step`);
  const build = useBuild(HERO, loadBuild), [, bump] = useState(0);
  const player = useMemo(() => (build ? new Player(build.steps) : null), [build]);
  const timer = useRef(0), from = (ms: number) => { clearTimeout(timer.current); timer.current = window.setTimeout(() => player?.goto(0, 'all'), ms); };
  useEffect(() => {
    if (!player) return;
    player.speed = 2; player.onChange = () => {
      bump((n) => n + 1);
      // Stand finished for a while, then start over.
      if (player.finished) from(6000);
    };
    return () => { clearTimeout(timer.current); player.onChange = undefined; };
  }, [player]);
  const s = player && player.step >= 0 ? build!.steps[player.step] : null;
  return <main id="main">
    <section class="hero" style={{ background: styleById(HERO.style).sky }}>
      <div class="hero-text">
        <h1>Build it block by block</h1>
        <p>{TOTAL} Minecraft buildings in {STYLES.length} styles. Each one takes you from the first foundation block to the last lamp inside, with every block counted.</p>
        <div class="row"><A href="/builds" class="btn">Browse all builds</A><A href={`/builds/${HERO.slug}`} class="btn quiet">Build this {typeOf(HERO).label.toLowerCase()}</A></div>
      </div>
      <div class="hero-stage">
        {/* Once it is drawn, show what it is all for, then build it. */}
        <Stage m={HERO} build={build} player={player} spin whole onState={(st) => { if (st !== 'loading' && !reduced() && player && !player.playing) from(5000); }} />
        <div class="hero-note"><b>{HERO.name}</b><span>{s ? `Step ${player!.step + 1} of ${HERO.steps}: ${s.title}` : `${HERO.steps} steps, ${num(HERO.blocks)} blocks`}</span>
          {!reduced() && player && <button type="button" onClick={() => { clearTimeout(timer.current); player.toggle(); }}>{player.playing ? 'Pause' : 'Play'}</button>}</div>
      </div>
      <svg class="ground" viewBox="0 0 160 8" preserveAspectRatio="none" aria-hidden="true" shape-rendering="crispEdges"><path d="M0 4h12v-1h9v1h16v1h14v-1h10v-2h13v1h11v2h17v-1h12v-1h10v1h15v-2h12v1h9V8H0z" /></svg>
    </section>

    <section class="wonders" aria-labelledby="h-wonders">
      <h2 id="h-wonders">Wonders</h2>
      <p class="lede">{WONDERS} one-off showpieces: beasts, cities, ships and machines. Each one is hollow, with furnished rooms inside, and is taught in small steps like everything else here.</p>
      <div class="wall">{SHOWCASE.map((m, i) => <A key={m.slug} href={`/builds/${m.slug}`} style={{ background: styleById(m.style).sky }} class={styleById(m.style).dusk ? 'dark' : ''}>
        <img src={i ? pic(m.slug) : '/renders/wonder-big.webp'} width={i ? 400 : 960} height={i ? 300 : 720} alt="" loading="lazy" /><strong>{m.name}</strong><span>{num(m.blocks)} blocks, {m.steps} steps</span></A>)}</div>
      <p class="pair"><A href="/builds?type=wonder" class="btn quiet">See all {WONDERS} wonders</A> <A href="/builds?style=mixed" class="btn quiet">See houses that mix two styles</A></p>
    </section>

    <section class="styles" aria-labelledby="h-styles">
      <h2 id="h-styles">Pick a style</h2>
      <div class="quilt">{STYLES.map((st) => { return <A key={st.id} href={`/builds?style=${st.id}`} style={{ background: st.sky }} class={st.dusk ? 'dark' : ''}>
        <img src={`/renders/style-${st.id}.webp`} width={480} height={400} alt="" loading="lazy" /><strong>{st.name}</strong><span>{st.blurb}</span></A>; })}</div>
    </section>

    <section class="how wrap" aria-labelledby="h-how">
      <h2 id="h-how">How a build goes</h2>
      <p class="lede">Outside first, inside second. Play the whole thing, or take one step, build it in your world, and come back. Your place is kept.</p>
      <ol>{MOMENTS.map(([k, t, d]) => <li key={k}><img src={`/renders/how-${k}.webp`} width={480} height={360} alt="" loading="lazy" /><h3>{t}</h3><p>{d}</p></li>)}</ol>
      <A href={`/builds/${SHOWN.slug}`} class="btn quiet">See all {SHOWN.steps} steps of {SHOWN.name}</A>
    </section>

    <section class="wrap" aria-labelledby="h-types">
      <h2 id="h-types">Know what you need?</h2>
      <ul class="types">{TYPES.map((t) => <li key={t.id}><A href={`/builds?type=${t.id}`}>{t.plural}</A> <span>{CATALOG.filter((m) => m.type === t.id).length}</span></li>)}</ul>
    </section>

    <section class="wrap" aria-labelledby="h-big">
      <h2 id="h-big">Big projects</h2>
      <p class="lede">One from every style, each a different kind of building, furnished on every floor. None has fewer than {Math.min(...BIGGEST.map((m) => m.rooms))} rooms.</p>
      <div class="cards">{BIGGEST.map((m) => <Card key={m.slug} m={m} note={`${m.rooms} rooms, ${m.steps} steps`} />)}</div>
    </section>
  </main>;
}
/** One big build from every style, each a different kind of building. */
const BIGGEST = STYLES.reduce<typeof CATALOG>((out, s) => {
  const free = CATALOG.filter((m) => m.style === s.id && m.type !== 'wonder' && !out.some((o) => o.type === m.type));
  return [...out, free.reduce((a, b) => (b.blocks > a.blocks ? b : a))];
}, []).sort((a, b) => b.blocks - a.blocks);
