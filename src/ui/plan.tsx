import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { block } from '../engine/blocks';
import { itemId, itemName, type Build } from '../engine/generate';
import { tile } from './icons';
import { Icon } from './util';

const ARROW = new Set(['stairs', 'ladder', 'chest', 'bed', 'door', 'sign', 'banner', 'trapdoor']);
const heightName = (y: number) => (y < 0 ? 'one block into the ground' : y === 0 ? 'on the ground' : `${y + 1} blocks up`);

/** The layer grid: one storey-slice of a step seen from above, front of the building at the bottom. */
export function Plan({ build, step, follow }: { build: Build; step: number; /** Height being built right now, or null when paused. */ follow: number | null }) {
  const s = build.steps[step], ref = useRef<HTMLCanvasElement>(null);
  const layers = useMemo(() => [...new Set(build.cells.slice(s.from, s.to).map((c) => c.y))].sort((a, b) => a - b), [build, step]);
  const [i, setI] = useState(0), [at, setAt] = useState<[number, number] | null>(null);
  useEffect(() => { setI(0); setAt(null); }, [step, build]);
  useEffect(() => { if (follow !== null) { const n = layers.indexOf(follow); if (n >= 0) setI(n); } }, [follow, layers]);
  const y = layers[Math.min(i, layers.length - 1)] ?? 0;
  const view = useMemo(() => {
    const mine = build.cells.slice(s.from, s.to), now = new Map(mine.filter((c) => c.y === y).map((c) => [`${c.x},${c.z}`, c])), old = new Map(build.cells.slice(0, s.from).filter((c) => c.y === y).map((c) => [`${c.x},${c.z}`, c]));
    // Frame the step, not the whole plot, with two blocks to spare. Hold the frame still across its layers.
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const c of mine) { x0 = Math.min(x0, c.x); x1 = Math.max(x1, c.x); z0 = Math.min(z0, c.z); z1 = Math.max(z1, c.z); }
    x0 -= 1; x1 += 1; z0 -= 1; z1 += 1; while (x1 - x0 < 10) { x0--; x1++; } while (z1 - z0 < 6) { z0--; z1++; }
    return { now, old, x0, z0, w: x1 - x0 + 1, h: z1 - z0 + 1 };
  }, [build, step, y]);
  useEffect(() => {
    const c = ref.current!, g = c.getContext('2d')!, Q = Math.max(12, Math.round((c.clientWidth * Math.min(2, devicePixelRatio || 1)) / view.w)), f = Q / 32; c.width = view.w * Q; c.height = view.h * Q; g.imageSmoothingEnabled = false;
    g.fillStyle = '#eef3f8'; g.fillRect(0, 0, c.width, c.height);
    for (let z = 0; z < view.h; z++) for (let x = 0; x < view.w; x++) {
      const k = `${x + view.x0},${z + view.z0}`, n = view.now.get(k), o = view.old.get(k), X = x * Q, Y = z * Q;
      if (o) { g.fillStyle = '#c3cdd9'; g.fillRect(X, Y, Q, Q); }
      if (n) {
        const b = block(n.b), small = !b.solid && !['slab', 'stairs', 'glass', 'leaves', 'path', 'carpet', 'bed', 'water', 'low', 'chest'].includes(b.shape), p = small ? Math.round(6 * f) : 0;
        if (b.shape === 'pane') { g.fillStyle = '#8fc3dd'; g.fillRect(X, Y, Q, Q); }
        g.drawImage(tile(small ? b.front ?? b.side : b.top), X + p, Y + p, Q - 2 * p, Q - 2 * p);
        if (ARROW.has(b.shape)) { g.save(); g.translate(X + Q / 2, Y + Q / 2); g.scale(f, f); g.rotate((n.f * Math.PI) / 2); g.fillStyle = '#fff'; g.strokeStyle = '#14203d'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(0, -9); g.lineTo(8, 6); g.lineTo(-8, 6); g.closePath(); g.stroke(); g.fill(); g.restore(); }
      }
      g.strokeStyle = 'rgba(20,32,61,.16)'; g.lineWidth = 1; g.strokeRect(X + 0.5, Y + 0.5, Q, Q);
    }
    if (at) { g.strokeStyle = '#2b47b8'; g.lineWidth = 5; g.strokeRect((at[0] - view.x0) * Q + 2, (at[1] - view.z0) * Q + 2, Q - 4, Q - 4); }
  }, [view, at]);
  const pick = (e: PointerEvent) => { const r = ref.current!.getBoundingClientRect(); setAt([Math.floor(((e.clientX - r.left) / r.width) * view.w) + view.x0, Math.floor(((e.clientY - r.top) / r.height) * view.h) + view.z0]); };
  const here = at && (view.now.get(`${at[0]},${at[1]}`) ?? view.old.get(`${at[0]},${at[1]}`)), done = at && here && !view.now.has(`${at[0]},${at[1]}`);
  const count = new Map<string, number>(); for (const c of view.now.values()) { const k = itemName(itemId(c.b)); count.set(k, (count.get(k) ?? 0) + 1); }
  const words = [...count].map(([n, k]) => `${k} ${n.toLowerCase()}`).join(', ');
  return <section class="plan" aria-label="Layer grid">
    <div class="plan-head">
      <h3>Seen from above</h3>
      <div class="stepper"><button type="button" aria-label="Lower layer" disabled={i <= 0} onClick={() => setI(i - 1)}><Icon n="minus" /></button>
        <span>Layer {Math.min(i, layers.length - 1) + 1} of {layers.length}</span>
        <button type="button" aria-label="Higher layer" disabled={i >= layers.length - 1} onClick={() => setI(i + 1)}><Icon n="plus" /></button></div>
    </div>
    <canvas ref={ref} role="img" aria-label={`Layer ${i + 1}, ${heightName(y)}: ${words}`} onPointerDown={pick} onPointerMove={(e) => { if (e.pointerType === 'mouse') pick(e); }} onPointerLeave={(e) => { if (e.pointerType === 'mouse') setAt(null); }} />
    <p class="plan-foot" aria-live="off">{here ? <><b>{itemName(itemId(here.b))}</b>{done ? ', already placed' : ARROW.has(block(here.b).shape) ? ', arrow shows which way it faces' : ''}</> : <>This layer sits {heightName(y)}. Grey is already built. The front is at the bottom.</>}</p>
  </section>;
}
