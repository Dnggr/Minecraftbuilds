import { useEffect, useRef, useState } from 'preact/hooks';
import type { Build } from '../engine/generate';
import type { BuildMeta } from '../engine/catalog';
import { styleById } from '../engine/styles';
import { LAPSE, LEAD, type Player } from '../player';
import type { Viewer } from '../viewer/viewer';
import { pic, reduced } from './util';

export type StageState = 'loading' | 'ready' | 'failed';
interface Props { m: BuildMeta; build: Build | null; player: Player | null; spin?: boolean; whole?: boolean; onViewer?: (v: Viewer | null) => void; onState?: (s: StageState) => void; onBlock?: (order: number) => void }

/** The 3D view. Shows the finished picture until the model is ready, and keeps it if the browser has no WebGL. */
export function Stage({ m, build, player, spin, whole, onViewer, onState, onBlock }: Props) {
  const host = useRef<HTMLDivElement>(null), [st, setSt] = useState<StageState>('loading');
  useEffect(() => {
    if (!build || !player) return;
    let v: Viewer | null = null, gone = false, seen = -1;
    const c = document.createElement('canvas'); c.setAttribute('aria-label', `3D model of ${m.name}. Drag to turn it.`); c.setAttribute('role', 'img');
    const say = (s: StageState) => { if (!gone) { setSt(s); onState?.(s); } };
    say('loading');
    import('../viewer/viewer').then(({ Viewer }) => {
      if (gone) return;
      host.current!.append(c);
      try { v = new Viewer(c, build, { reducedMotion: reduced(), spin: spin && !reduced(), whole }); } catch (e) { console.warn('3D view unavailable:', e); c.remove(); say('failed'); return; }
      let shown: number | null = null, at = -1;
      const sync = () => {
        if (player.step !== shown) { const first = shown === null; shown = player.step; v!.setStep(shown < 0 ? null : shown, first); }
        at = player.p;
        v!.onTime = player.mode === 'lapse'; v!.orbit = player.mode === 'lapse' && !player.landed && !reduced() ? (2 * Math.PI) / (LEAD + LAPSE) : 0;
        if (player.step < 0 && player.mode !== 'lapse') v!.finish(); else v!.setProgress(player.p, player.fall);
        if (player.current !== seen) { seen = player.current; onBlock?.(seen); }
      };
      // Buttons move the player between frames, so compare rather than trust tick alone.
      v.onFrame = (dt) => { if (player.tick(dt) || shown !== player.step || at !== player.p) sync(); };
      // The browser may take the graphics card away and give it back later. Show the picture meanwhile.
      c.addEventListener('webglcontextlost', (e) => { if (!gone) { e.preventDefault(); say('failed'); } });
      c.addEventListener('webglcontextrestored', () => { if (!gone) { v!.resize(); sync(); say('ready'); } });
      sync(); onViewer?.(v); say('ready');
    }, () => say('failed'));
    // Without a 3D view nothing calls tick, so a slow timer keeps the written steps moving.
    const slow = setInterval(() => { if (!v || c.isConnected === false) player.tick(0.25); }, 250);
    return () => { gone = true; clearInterval(slow); onViewer?.(null); v?.dispose(); c.remove(); };
  }, [build, player]);
  return <div class={`stage ${st}`} style={{ background: styleById(m.style).sky }}>
    <img class="poster" src={whole ? '/renders/hero.webp' : pic(m.slug)} width={400} height={300} alt={`${m.name}, finished`} />
    <div class="host" ref={host} />
  </div>;
}
/** The page appears first. The build follows from a worker. */
export function useBuild(m: BuildMeta | undefined, load: (m: BuildMeta, cheap?: boolean) => Promise<Build>, cheap = false): Build | null {
  const [b, set] = useState<{ slug: string; cheap: boolean; build: Build } | null>(null);
  useEffect(() => { if (!m) return; let off = false; const t = setTimeout(() => load(m, cheap).then((build) => { if (!off) set({ slug: m.slug, cheap, build }); }), 30); return () => { off = true; clearTimeout(t); }; }, [m?.slug, cheap]);
  return b && b.slug === m?.slug && b.cheap === cheap ? b.build : null;
}
