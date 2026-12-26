import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { GRAIN, block } from '../engine/blocks';
import { itemId, itemName, type Build } from '../engine/generate';
import type { Cell } from '../engine/grid';
import { tile } from './icons';
import { Icon } from './util';

/** What the arrow on a block means. A trapdoor only has one while it stands open. */
const POINTS: Record<string, string> = { stairs: 'the tall side', chest: 'the front', bed: 'the pillow end', ladder: 'away from its wall', sign: 'away from its wall', banner: 'away from its wall', door: 'the edge it stands on', trapdoor: 'away from the wall it stands against' };
const points = (c: Cell) => { const b = block(c.b); return b.shape === 'trapdoor' && c.h !== 2 ? '' : POINTS[b.shape] ?? (b.shape === 'cube' && b.front ? 'the front' : ''); };
const lies = (c: Cell) => GRAIN.test(c.b) && c.f > 0;
/** Blocks that sit in the upper half of their space. */
const upper = (c: Cell) => c.h === 1 && ['slab', 'stairs', 'trapdoor'].includes(block(c.b).shape);
function pose(c: Cell): string {
  const sh = block(c.b).shape, out: string[] = [];
  if (sh === 'slab') out.push(c.h ? 'top half' : 'bottom half');
  if (sh === 'stairs' && c.h) out.push('upside down');
  if (sh === 'trapdoor') out.push(c.h === 2 ? 'open' : c.h ? 'closed, against the block above' : 'closed, on the floor');
  if (sh === 'lantern' && c.h) out.push('hanging');
  if (lies(c)) out.push(c.f === 1 ? 'lying left to right' : 'lying front to back');
  const p = points(c); if (p) out.push(`arrow to ${p}`);
  return out.map((s) => `, ${s}`).join('');
}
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
        if (lies(n)) { g.save(); g.translate(X + Q / 2, Y + Q / 2); if (n.f === 1) g.rotate(Math.PI / 2); g.drawImage(tile(b.side), -Q / 2, -Q / 2, Q, Q); g.restore(); }
        else g.drawImage(tile(small ? b.front ?? b.side : b.top), X + p, Y + p, Q - 2 * p, Q - 2 * p);
        if (upper(n)) { g.fillStyle = '#14203d'; g.fillRect(X, Y, Q, 9 * f); g.fillStyle = '#f7c325'; g.fillRect(X + 2 * f, Y + 2 * f, Q - 4 * f, 5 * f); }
        if (points(n)) { g.save(); g.translate(X + Q / 2, Y + Q / 2); g.scale(f, f); g.rotate((n.f * Math.PI) / 2); g.fillStyle = '#fff'; g.strokeStyle = '#14203d'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(0, -9); g.lineTo(8, 6); g.lineTo(-8, 6); g.closePath(); g.stroke(); g.fill(); g.restore(); }
      }
      g.strokeStyle = 'rgba(20,32,61,.16)'; g.lineWidth = 1; g.strokeRect(X + 0.5, Y + 0.5, Q, Q);
    }
    if (at) { g.strokeStyle = '#2b47b8'; g.lineWidth = 5; g.strokeRect((at[0] - view.x0) * Q + 2, (at[1] - view.z0) * Q + 2, Q - 4, Q - 4); }
  }, [view, at]);
  const pick = (e: PointerEvent) => { const r = ref.current!.getBoundingClientRect(); setAt([Math.floor(((e.clientX - r.left) / r.width) * view.w) + view.x0, Math.floor(((e.clientY - r.top) / r.height) * view.h) + view.z0]); };
  const here = at && (view.now.get(`${at[0]},${at[1]}`) ?? view.old.get(`${at[0]},${at[1]}`)), done = at && here && !view.now.has(`${at[0]},${at[1]}`);
  const all = [...view.now.values()], has = (sh: string) => all.some((c) => block(c.b).shape === sh), up = all.filter(upper).map((c) => block(c.b).shape);
  const marks = {
    arrow: has('stairs') ? 'Arrow: the tall side of stairs. On other blocks, tap to see.' : all.some(points) ? 'Arrow: the way it points. Tap a block to see.' : '',
    up: up.length ? `Yellow bar: ${[up.includes('slab') && 'slab in the top half', up.includes('stairs') && 'stairs upside down', up.includes('trapdoor') && 'trapdoor against the block above'].filter(Boolean).join(', ')}.` : '',
  };
  const count = new Map<string, number>(); for (const c of view.now.values()) { const k = itemName(itemId(c.b)); count.set(k, (count.get(k) ?? 0) + 1); }
  const words = [...count].map(([n, k]) => `${k} ${n.toLowerCase()}`).join(', ');
  return <section class="plan" aria-label="Layer grid">
    <div class="plan-head">
      <h3>Seen from above</h3>
      <div class="stepper"><button type="button" aria-label="Lower layer" disabled={i <= 0} onClick={() => setI(i - 1)}><Icon n="minus" /></button>
        <span>Layer {Math.min(i, layers.length - 1) + 1} of {layers.length}</span>
        <button type="button" aria-label="Higher layer" disabled={i >= layers.length - 1} onClick={() => setI(i + 1)}><Icon n="plus" /></button></div>
    </div>
    <canvas ref={ref} style={{ aspectRatio: `${view.w} / ${view.h}`, width: `min(100%, ${Math.floor((460 * view.w) / view.h)}px)` }} role="img" aria-label={`Layer ${i + 1}, ${heightName(y)}: ${words}`} onPointerDown={pick} onPointerMove={(e) => { if (e.pointerType === 'mouse') pick(e); }} onPointerLeave={(e) => { if (e.pointerType === 'mouse') setAt(null); }} />
    <p class="plan-foot" aria-live="off">{here ? <><b>{itemName(itemId(here.b))}</b>{pose(here)}{done ? ', already placed' : ''}</> : <>This layer sits {heightName(y)}. Grey is already built. The front is at the bottom.</>}</p>
    {(marks.up || marks.arrow) && <ul class="key">
      {marks.arrow && <li><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 2l8 15H2z" fill="#fff" stroke="#14203d" stroke-width="2.4" /></svg>{marks.arrow}</li>}
      {marks.up && <li><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M0 0h20v20H0z" fill="#cdd8e6" /><path d="M0 0h20v7H0z" fill="#14203d" /><path d="M1.5 1.5h17v4h-17z" fill="#f7c325" /></svg>{marks.up}</li>}
    </ul>}
  </section>;
}
