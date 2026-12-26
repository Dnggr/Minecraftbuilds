import { useEffect, useMemo, useState } from 'preact/hooks';
import { CATALOG, FEATURED, loadBuild } from '../engine/catalog';
import { TYPES } from '../engine/plans';
import { STYLES, styleById } from '../engine/styles';
import { Player } from '../player';
import { Stage, useBuild } from './stage';
import { A, Card, TOTAL, num, reduced, typeOf, useTitle } from './util';

const HERO = FEATURED[0], SHOWN = FEATURED[1];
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
  useEffect(() => {
    if (!player) return;
    player.speed = 2; player.onChange = () => {
      bump((n) => n + 1);
      // Stand finished for a while, then start over.
      if (player.finished) { clearTimeout(t); t = window.setTimeout(() => player.goto(0, 'all'), 6000); }
    };
    let t = 0; if (!reduced()) player.goto(0, 'all');
    return () => { clearTimeout(t); player.onChange = undefined; };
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
        <Stage m={HERO} build={build} player={player} spin whole />
        <div class="hero-note"><b>{HERO.name}</b><span>{s ? `Step ${player!.step + 1} of ${HERO.steps}: ${s.title}` : `${HERO.steps} steps, ${num(HERO.blocks)} blocks`}</span>
          {!reduced() && player && <button type="button" onClick={() => player.toggle()}>{player.playing ? 'Pause' : 'Play'}</button>}</div>
      </div>
      <svg class="ground" viewBox="0 0 160 8" preserveAspectRatio="none" aria-hidden="true" shape-rendering="crispEdges"><path d="M0 4h12v-1h9v1h16v1h14v-1h10v-2h13v1h11v2h17v-1h12v-1h10v1h15v-2h12v1h9V8H0z" /></svg>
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
      <h2 id="h-big">The biggest projects</h2>
      <p class="lede">The largest build in each style: walled castles, tower blocks and grand halls, furnished on every floor. {CATALOG.length - BIGGEST.length} more in the library, down to {num(Math.min(...CATALOG.map((m) => m.blocks)))} blocks.</p>
      <div class="cards">{BIGGEST.map((m) => <Card key={m.slug} m={m} note={`${m.rooms} rooms, ${m.steps} steps`} />)}</div>
    </section>
  </main>;
}
/** The largest build of each style. */
const BIGGEST = STYLES.map((s) => CATALOG.filter((m) => m.style === s.id).reduce((a, b) => (b.blocks > a.blocks ? b : a))).sort((a, b) => b.blocks - a.blocks);
