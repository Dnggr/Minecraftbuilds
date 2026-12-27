import { effort, perStack, type Trip } from '../engine/survival';
import { still, type Input } from '../viewer/walk';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { CATALOG, LEVELS, SIZES, findBuild, loadBuild, type BuildMeta } from '../engine/catalog';
import { itemName, type Build } from '../engine/generate';
import type { FileKind } from '../engine/schematic';
import type { Phase } from '../engine/shell';
import { styleById, inText } from '../engine/styles';
import { Player, readStep } from '../player';
import { clearStep, get, setCheap, setSpeed, setStep, toggleGot, useStore } from '../store';
import type { Viewer } from '../viewer/viewer';
import { BlockIcon } from './icons';
import { NotFound } from './misc';
import { Plan } from './plan';
import { Stage, useBuild, type StageState } from './stage';
import { IDEAS } from '../data/ideas';
import { Card, Icon, SaveButton, focusTitle, num, pinterest, youtube, typeOf, useTitle } from './util';

/** Keys for walking. The arrow keys turn, so one hand is enough. */
const WALK: Record<string, Partial<Input>> = { KeyW: { ahead: 1 }, ArrowUp: { ahead: 1 }, KeyS: { ahead: -1 }, ArrowDown: { ahead: -1 }, KeyA: { side: -1 }, KeyD: { side: 1 }, ArrowLeft: { turn: -1 }, ArrowRight: { turn: 1 }, Space: { up: true }, ShiftLeft: { down: true }, ShiftRight: { down: true }, KeyC: { down: true } };
const PAD: [string, string, string, Partial<Input>][] = [['Walk forward', 'Forward', 'f', { ahead: 1 }], ['Step left', 'Left', 'l', { side: -1 }], ['Walk back', 'Back', 'b', { ahead: -1 }], ['Step right', 'Right', 'r', { side: 1 }], ['Jump or climb', 'Up', 'u', { up: true }], ['Climb down', 'Down', 'd', { down: true }]];
const PHASE: Record<Phase, string> = { foundation: 'Foundation', walls: 'Walls', roof: 'Roof', detail: 'Outside detail', floors: 'Floors and stairs', rooms: 'Rooms', furniture: 'Furniture', lighting: 'Lighting' };
const FILES: [FileKind, string][] = [['litematic', 'Litematica'], ['schem', 'WorldEdit']];
/** Video formats, best first. */
const KINDS = ['video/mp4;codecs=avc1.640033', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];
const download = (data: Blob, name: string) => { const url = URL.createObjectURL(data), a = document.createElement('a'); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000); };
const SPEEDS = [0.5, 1, 2, 4];
const stacks = (id: string, n: number) => {
  const per = perStack(id);
  if (per === 1 || n <= per) return '';
  const full = Math.floor(n / per), rest = n % per;
  return `${full} ${full === 1 ? 'stack' : 'stacks'}${rest ? ` and ${rest}` : ''}`;
};

export function BuildPage({ slug }: { slug: string }) {
  const m = findBuild(slug);
  return m ? <Guide key={slug} m={m} /> : <NotFound what="build" />;
}
function Guide({ m }: { m: BuildMeta }) {
  const s = styleById(m.style), t = typeOf(m), store = useStore();
  useTitle(`${m.name}, a ${inText(s)} ${t.label.toLowerCase()} in ${m.steps} steps | Blockwright`);
  const build = useBuild(m, loadBuild, store.cheap), [, bump] = useState(0), [view, setView] = useState<StageState>('loading'), [roof, setRoof] = useState(false), [y, setY] = useState<number | null>(null);
  const viewer = useRef<Viewer | null>(null), panel = useRef<HTMLDivElement>(null), work = useRef<HTMLDivElement>(null);
  const player = useMemo(() => {
    if (!build) return null;
    const p = new Player(build.steps); p.speed = get().speed;
    const i = readStep(location.search, build.steps.length); if (i >= 0) p.goto(i, 'idle');
    return p;
  }, [build]);
  useEffect(() => {
    if (!player) return;
    const show = () => {
      bump((n) => n + 1);
      const q = player.step < 0 ? '' : `?step=${player.step + 1}`;
      if (location.pathname === `/builds/${m.slug}` && location.search !== q) history.replaceState(history.state, '', location.pathname + q);
      if (!player.playing) setY(null);
    };
    // Only moving through the build saves a place. Opening a link to some step does not overwrite where you were.
    player.onChange = () => { show(); if (player.finished) setStep(m.slug, m.steps + 1); else if (player.step >= 0) setStep(m.slug, player.step + 1); };
    show();
    return () => { player.onChange = undefined; if (player.mode === 'lapse') player.overview(); };
  }, [player]);
  useEffect(() => {
    if (!player) return;
    const key = (e: KeyboardEvent) => {
      if (viewer.current?.walker || e.ctrlKey || e.metaKey || e.altKey) return;
      const el = e.target as HTMLElement, bar = el.classList.contains('scrub'); if ((/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName) && !(bar && e.key === ' ')) || (e.key === ' ' && /^(BUTTON|A|SUMMARY)$/.test(el.tagName))) return;
      if (e.key === ' ') player.toggle(); else if (e.key === 'ArrowRight') player.next(); else if (e.key === 'ArrowLeft') player.prev(); else return;
      e.preventDefault();
    };
    addEventListener('keydown', key); return () => removeEventListener('keydown', key);
  }, [player]);
  const step = player?.step ?? -1, info = build && step >= 0 ? build.steps[step] : null;
  const resume = store.step[m.slug] ?? 0, going = resume > 0 && resume <= m.steps && !player?.finished;
  // Steps differ in length, so bring the panel back to its top when the step changes.
  const from = useRef(step);
  useEffect(() => {
    if (from.current === step) return; const swapped = from.current < 0 || step < 0; from.current = step;
    const pn = panel.current!; pn.scrollTo(0, 0);
    // The button that was pressed goes away with the old panel, so hand the keyboard on to the new heading.
    if (swapped && (document.activeElement === document.body || !document.activeElement)) focusTitle(pn);
    // On a phone the page itself scrolls. Leave it alone while the whole build plays.
    const top = work.current!.offsetTop; if (player?.mode !== 'all' && scrollY > top && getComputedStyle(pn).overflowY === 'visible') scrollTo(0, top);
  }, [step]);
  // Looking inside belongs to the overview. Any step decides for itself whether the roof is on.
  useEffect(() => { if (step >= 0) setRoof(false); viewer.current?.setRoofOff(roof && step < 0); }, [roof, step]);
  const start = (i: number, mode: 'all' | 'step' = 'all') => { player?.goto(i, mode); };
  const [walking, setWalking] = useState(false), [room, setRoom] = useState(-1), entry = useRef<HTMLButtonElement>(null);
  const enter = () => { player!.overview(); setRoof(false); setRoom(-1); setWalking(true); if (getComputedStyle(panel.current!).overflowY === 'visible') scrollTo(0, work.current!.offsetTop); };
  // A layout effect, so keys already work in the moment the walk bar shows.
  useLayoutEffect(() => {
    const v = viewer.current; if (!walking || !v) return;
    if (view !== 'ready') { setWalking(false); return; }
    v.onRoom = setRoom; v.enter();
    const held = new Set<string>(), fresh = still(), set = () => { Object.assign(v.input, fresh); for (const k of held) { const w = WALK[k]; v.input.ahead += w.ahead ?? 0; v.input.side += w.side ?? 0; v.input.turn += w.turn ?? 0; v.input.up ||= !!w.up; v.input.down ||= !!w.down; } };
    const down = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setWalking(false); return; }
      const el = e.target as HTMLElement; if (e.ctrlKey || e.metaKey || e.altKey || !WALK[e.code] || el.tagName === 'SELECT' || el.tagName === 'INPUT' || (e.code === 'Space' && /^(BUTTON|A|SUMMARY)$/.test(el.tagName))) return;
      e.preventDefault(); held.add(e.code); set();
    };
    const up = (e: KeyboardEvent) => { if (held.delete(e.code)) set(); }, drop = () => { held.clear(); set(); };
    addEventListener('keydown', down); addEventListener('keyup', up); addEventListener('blur', drop);
    return () => { removeEventListener('keydown', down); removeEventListener('keyup', up); removeEventListener('blur', drop); v.onRoom = undefined; v.leave(); requestAnimationFrame(() => entry.current?.focus({ preventScroll: true })); };
  }, [walking, view]);
  // Choosing a step, or playing, ends the walk.
  useEffect(() => { if (step >= 0) setWalking(false); }, [step]);
  const hold = (on: Partial<Input>) => { const v = viewer.current; if (v) Object.assign(v.input, on); }, letGo = (on: Partial<Input>) => { const v = viewer.current, s = still(); if (v) for (const k of Object.keys(on) as (keyof Input)[]) Object.assign(v.input, { [k]: s[k] }); };
  const got = store.got[m.slug] ?? [];
  const [saving, setSaving] = useState<FileKind | ''>(''), [told, setTold] = useState('');
  const save = async (kind: FileKind) => {
    setSaving(kind); setTold('');
    try {
      const { pack, schematic } = await import('../engine/schematic'); download(await pack(schematic(build!, m.name, kind)), `${m.slug}.${kind}`);
      setTold(`Saved ${m.slug}.${kind} to your downloads.`);
    } catch { setTold('Your browser could not make the file. Try a newer version of Chrome, Edge, Firefox or Safari.'); }
    setSaving('');
  };
  const lapsing = player?.mode === 'lapse', [film, setFilm] = useState('');
  // Records the 3D view while the time-lapse runs. Stopping early throws the recording away.
  const record = () => {
    const type = KINDS.find((t) => MediaRecorder.isTypeSupported(t)), stream = viewer.current?.stream(); if (!stream || !type) { setFilm('Your browser cannot record video. Try a newer version of Chrome, Edge, Firefox or Safari.'); return; }
    const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 12e6 }), parts: Blob[] = []; let whole = false;
    rec.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
    rec.onstop = () => { stream.getTracks().forEach((t) => t.stop()); if (!whole) { setFilm(''); return; } const ext = type.includes('mp4') ? 'mp4' : 'webm'; download(new Blob(parts, { type }), `${m.slug}.${ext}`); setFilm(`Saved ${m.slug}.${ext} to your downloads.`); };
    viewer.current!.stepBack(); player!.lapse(); rec.start(1000); setFilm('Recording. Keep this tab open until it is done.');
    const wait = setInterval(() => { if (player!.mode === 'lapse') { whole = player!.landed; return; } clearInterval(wait); rec.stop(); }, 100);
  };
  return <main id="main" class="guide">
    <div class="work" ref={work}>
      <div class="left" style={{ background: s.sky }}>
        <Stage m={m} build={build} player={player} onState={setView} onViewer={(v) => { viewer.current = v; }} onBlock={(o) => { if (player?.playing && build) setY(build.cells[o].y); }} />
        {view === 'failed' && <p class="nogl">Your browser cannot show the 3D model. The written steps and the layer grids still have everything you need.</p>}
        {view !== 'failed' && !walking && <div class="tools" role="group" aria-label="View">
          <button type="button" aria-label="Zoom in" title="Zoom in" onClick={() => viewer.current?.zoom(0.75)}><Icon n="plus" /></button>
          <button type="button" aria-label="Zoom out" title="Zoom out" onClick={() => viewer.current?.zoom(1.33)}><Icon n="minus" /></button>
          <button type="button" aria-label="Turn left" title="Turn left" onClick={() => viewer.current?.turn(Math.PI / 4)}><Icon n="left" /></button>
          <button type="button" aria-label="Turn right" title="Turn right" onClick={() => viewer.current?.turn(-Math.PI / 4)}><Icon n="right" /></button>
          <button type="button" aria-label="Reset the view" title="Reset the view" onClick={() => viewer.current?.resetView()}><Icon n="reset" /></button>
          {!info && <button type="button" class="wide" aria-pressed={roof} onClick={() => setRoof(!roof)}><Icon n="roof" />{roof ? 'Roof on' : 'Look inside'}</button>}
        </div>}
        {walking && build && <div class="stroll">
          <p class="keyhint">Drag to look around. Walk with W A S D or the arrow keys. Space climbs, Shift climbs down.</p>
          <div class="pad">{PAD.map(([label, word, k, on]) => <button key={k} type="button" class={k} aria-label={label} onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); hold(on); }} onPointerUp={() => letGo(on)} onPointerCancel={() => letGo(on)} onLostPointerCapture={() => letGo(on)} onContextMenu={(e) => e.preventDefault()} onKeyDown={(e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); hold(on); } }} onKeyUp={() => letGo(on)} onBlur={() => letGo(on)}>{word}</button>)}</div>
        </div>}
        {walking && build ? <div class="deck walkbar">
          <label>Place <select value={room} onChange={(e) => { viewer.current?.goTo(Number(e.currentTarget.value)); e.currentTarget.blur(); }}><option value={-1}>Outside</option>{build.tour.rooms.map((r, i) => <option key={i} value={i}>{r.name[0].toUpperCase() + r.name.slice(1)}{build.tour.rooms.filter((q) => q.name === r.name).length > 1 ? ` ${build.tour.rooms.slice(0, i + 1).filter((q) => q.name === r.name).length}` : ''}</option>)}</select></label>
          <button type="button" class="btn" onClick={() => setWalking(false)}>Leave</button>
        </div> : <div class="deck">
          <StepBar build={build} count={m.steps} step={step} disabled={!player} onPick={(i) => (i < 0 ? player!.overview() : start(i, 'step'))} />
          <div class="keys">
            <button type="button" aria-label="Previous step" disabled={!player || step < 0} onClick={() => player!.prev()}><Icon n="prev" /></button>
            <button type="button" class="play" disabled={!player} onClick={() => player!.toggle()}><Icon n={player?.playing ? 'pause' : 'play'} />{lapsing ? 'Stop' : player?.playing ? 'Pause' : step < 0 ? 'Play' : 'Play on'}</button>
            <button type="button" aria-label="Next step" disabled={!player} onClick={() => (step < 0 ? start(0, 'step') : player!.next())}><Icon n="next" /></button>
            <div class="speed" role="group" aria-label="Speed">{SPEEDS.map((v) => <button key={v} type="button" aria-pressed={store.speed === v} aria-label={`${v} times speed`} onClick={() => { setSpeed(v); if (player) player.speed = v; }}>{v}×</button>)}</div>
          </div>
        </div>}
      </div>

      <div class="panel" ref={panel}>
        <p class="sr" aria-live="polite">{info && build ? `Step ${step + 1} of ${build.steps.length}: ${info.title}` : ''}</p>
        {info && build ? <div class="step" key="step">
          <button type="button" class="link" onClick={() => player!.overview()}>Back to {m.name}</button>
          <p class={`phase ${info.phase}`}><i />{PHASE[info.phase]}, step {step + 1} of {build.steps.length}</p>
          <h1>{info.title}</h1>
          <p class="say">{info.text}</p>
          {info.tip && <p class="tip">{info.tip}</p>}
          <h2>Blocks for this step</h2>
          <ul class="needs">{info.needs.map(([id, n]) => <li key={id}><BlockIcon id={id} /><b>{num(n)}</b><span>{itemName(id)}</span></li>)}</ul>
          <Plan build={build} step={step} follow={player!.playing ? y : null} />
          <div class="row"><button type="button" class="btn quiet" onClick={() => start(step, 'step')}>Replay this step</button><button type="button" class="btn" onClick={() => player!.next()}>{step === build.steps.length - 1 ? 'Finish' : 'Next step'}</button></div>
        </div> : <div class="over" key="over">
          {player?.finished && <p class="finished" role="status">Finished. Every block is in place, inside and out.</p>}
          <h1>{m.name}</h1>
          <p class="say">A {SIZES[m.size].toLowerCase()} {inText(s)}{m.mix ? ` and ${inText(styleById(m.mix))}` : ''} {t.label.toLowerCase()} with {m.floors === 1 ? 'one floor' : `${m.floors} floors`} and {m.rooms} furnished {m.rooms === 1 ? 'room' : 'rooms'}. {s.blurb}</p>
          <div class="row"><button type="button" class="btn" disabled={!player} onClick={() => start(going ? resume - 1 : 0, 'step')}>{going ? `Continue at step ${resume}` : player?.finished ? 'Build it again' : 'Start building'}</button><SaveButton m={m} wide />
            {going && <button type="button" class="link" onClick={() => { clearStep(m.slug); start(0, 'step'); }}>Start over</button>}</div>
          <dl class="facts"><div><dt>Level</dt><dd>{LEVELS[m.level]}</dd></div><div><dt>Blocks</dt><dd>{num(m.blocks)}</dd></div><div><dt>Plot</dt><dd>{m.w} by {m.d}</dd></div><div><dt>Height</dt><dd>{m.h}</dd></div></dl>
          {view === 'ready' && build && <><h2>Walk through it</h2>
          <p class="hint">Go in by the front door and see every room at your own height. Drag to look around. You can climb the ladders, or jump straight to a room.</p>
          <div class="row"><button type="button" class="btn quiet" ref={entry} disabled={walking || lapsing} onClick={enter}>Walk inside</button></div></>}
          {view === 'ready' && <><h2>Watch it rise</h2>
          <p class="hint">The whole outside goes up in about 25 seconds while the camera circles it.</p>
          <div class="row"><button type="button" class="btn quiet" onClick={() => { if (lapsing) player!.overview(); else { setRoof(false); viewer.current?.stepBack(); player!.lapse(); } }}>{lapsing ? 'Stop' : 'Play the time-lapse'}</button>
            {typeof MediaRecorder !== 'undefined' && <button type="button" class="btn quiet" disabled={lapsing} onClick={() => { setRoof(false); record(); }}>Save it as a video</button>}</div>
          <p class="hint" role="status">{film}</p></>}
          <h2>Steps</h2>
          <ol class="steps">{(build?.steps ?? []).map((st, i) => <li key={i} class={st.phase}><button type="button" onClick={() => start(i, 'step')}><i />{st.title}</button></li>)}</ol>
          <h2>Everything you need</h2>
          <p class="hint">Tick blocks off as you collect them.{got.length > 0 && build && ` ${build.materials.filter(([id]) => got.includes(id)).length} of ${build.materials.length} collected.`}</p>
          <ul class="mats">{(build?.materials ?? []).map(([id, n]) => <li key={id}><label><input type="checkbox" checked={got.includes(id)} onChange={() => toggleGot(m.slug, id)} /><BlockIcon id={id} /><span>{itemName(id)}</span><b>{num(n)}</b><small>{stacks(id, n)}</small></label></li>)}</ul>
          {build && <Survival build={build} cheap={store.cheap} />}
          <h2>Take it into the game</h2>
          <p class="hint">Made for Java Edition 1.21.4, with two free mods. Litematica shows the build as a see-through guide for you to fill in. WorldEdit places the whole build at once.</p>
          <div class="files">{FILES.map(([kind, mod]) => <button key={kind} type="button" class="btn quiet" disabled={!build || saving !== ''} onClick={() => save(kind)}>{saving === kind ? 'Making the file' : `Get the ${mod} file`}</button>)}</div>
          {told && <p class="hint" role="status">{told}</p>}
          <details class="howto"><summary>Where the files go</summary>
            <p><b>Litematica</b> Put the file in the <code>schematics</code> folder inside your <code>.minecraft</code> folder. In the game, press M and choose Load Schematics.</p>
            <p><b>WorldEdit</b> Put the file in WorldEdit's own <code>schematics</code> folder. In the game, stand in front of the plot, facing north, and type <code>//schem load {m.slug}</code> and then <code>//paste -a</code>. Type <code>//undo</code> to take it back.</p>
          </details>
          <p class="hint">Want more ideas? <a href={pinterest(m.mix ? `${s.name} ${styleById(m.mix).name}` : s.name, m.mix ? 'house' : t.label)} target="_blank" rel="noopener">See {m.mix ? `${inText(s)} and ${inText(styleById(m.mix))} houses` : `${inText(s)} ${t.plural.toLowerCase()}`} on Pinterest</a> or <a href={youtube(m.mix ? `${s.name} ${styleById(m.mix).name}` : s.name, m.mix ? 'house' : t.label)} target="_blank" rel="noopener">watch how others build them on YouTube</a>.</p>
          {IDEAS[m.slug] && <><h2>Where the ideas came from</h2>
          <p class="hint">This house is our own design. These builds gave us ideas for it.</p>
          <ul class="ideas">{IDEAS[m.slug].map(([site, title, by, url]) => <li key={url}><a href={url} target="_blank" rel="noopener">{title}</a> <span>by {by} on {site}</span></li>)}</ul></>}
        </div>}
      </div>
    </div>
    <Related m={m} />
  </main>;
}
const TRIP: Record<Trip, string> = { overworld: 'All of them come from the Overworld.', nether: 'Some come from the Nether.', end: 'Some come from the End, so you need to beat the dragon first.' };
/** What it takes to build this without creative mode. */
function Survival({ build, cheap }: { build: Build; cheap: boolean }) {
  const e = useMemo(() => effort(build), [build]), boxes = Math.ceil(e.stacks / 27), h = Math.round(e.hours);
  return <section class="survival" aria-label="Build it in survival">
    <h2>Build it in survival</h2>
    <p>Yes, you can. Every block here can be found or crafted in survival. {TRIP[e.trip]}</p>
    <dl class="facts"><div><dt>Placing time</dt><dd>{h < 1 ? 'Under 1 hour' : `About ${h} ${h === 1 ? 'hour' : 'hours'}`}</dd></div><div><dt>Storage</dt><dd>{boxes} {boxes === 1 ? 'chest' : 'chests'}</dd></div></dl>
    <p class="hint">Placing time means one block a second, without the time to gather. Storage counts single chests. Use scaffolding to reach high layers.</p>
    {(e.costly > 0 || cheap) && <><div class="row"><button type="button" class="btn quiet" aria-pressed={cheap} onClick={() => setCheap(!cheap)}>{cheap ? 'Use the original blocks' : 'Swap the costly blocks'}</button></div>
      <p class="hint" role="status">{cheap ? 'You see the cheap version of every build now. The 3D view, steps, lists and files all use it. The small pictures still show the original.' : `This build has ${num(e.costly)} costly ${e.costly === 1 ? 'block' : 'blocks'}, such as gold, iron, quartz or prismarine.${e.gold > 99 ? ` The gold alone takes ${num(e.gold * 9)} ingots.` : ''} The cheap version uses concrete, wood and stone in similar colours.`}</p></>}
    {e.hard.length > 0 && <details class="howto"><summary>How to get the harder blocks</summary><ul class="how-get">{e.hard.map((q) => <li key={q.name}><b>{q.name}, {num(q.n)}</b> {q.how}</li>)}</ul></details>}
  </section>;
}
/** One slider for all the steps, over a strip coloured by phase. A build can have 85 steps, too many for a button each. */
function StepBar({ build, count, step, disabled, onPick }: { build: Build | null; count: number; step: number; disabled: boolean; onPick: (i: number) => void }) {
  const strip = useMemo(() => {
    if (!build) return 'var(--line)';
    const at = (i: number) => `${((i / count) * 100).toFixed(2)}%`;
    return `linear-gradient(90deg, ${build.steps.map((s, i) => `var(--p-${s.phase}) ${at(i)} ${at(i + 1)}`).join(', ')})`;
  }, [build]);
  const st = build && step >= 0 ? build.steps[step] : null;
  return <div class="line">
    <i style={{ background: strip }} /><i class="past" style={{ background: strip, clipPath: `inset(0 ${100 - ((step + 1) / count) * 100}% 0 0)` }} />
    <input class="scrub" type="range" min={0} max={count} step={1} value={step + 1} disabled={disabled} aria-label="Step" aria-valuetext={st ? `Step ${step + 1} of ${count}: ${st.title}` : 'Finished building'} title={st ? `${step + 1}. ${st.title}` : 'Drag to any step'} onInput={(e) => onPick(+e.currentTarget.value - 1)} />
  </div>;
}
function Related({ m }: { m: BuildMeta }) {
  const s = styleById(m.style), t = typeOf(m), i = CATALOG.indexOf(m);
  const turn = <T,>(l: T[], by: number) => l.map((_, k) => l[(k * by + i) % l.length]).slice(0, 4);
  const same = turn(CATALOG.filter((o) => o.style === m.style && o.type !== m.type), 7), kind = turn(CATALOG.filter((o) => o.type === m.type && o.style !== m.style), 4);
  return <div class="wrap related">
    <h2>More {inText(s)} builds</h2><div class="cards">{same.map((o) => <Card key={o.slug} m={o} />)}</div>
    <h2>{t.plural} in other styles</h2><div class="cards">{kind.map((o) => <Card key={o.slug} m={o} />)}</div>
  </div>;
}
