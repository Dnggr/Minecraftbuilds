import { useEffect, useRef } from 'preact/hooks';
import { block, type Shape } from '../engine/blocks';
import { itemBlock } from '../engine/generate';
import { paint } from '../viewer/textures';

const tiles = new Map<string, HTMLCanvasElement>();
export function tile(key: string): HTMLCanvasElement {
  let c = tiles.get(key);
  if (!c) { c = document.createElement('canvas'); c.width = c.height = 16; c.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(paint(key)), 16, 16), 0, 0); tiles.set(key, c); }
  return c;
}
const FLAT = new Set<Shape>(['pane', 'door', 'trapdoor', 'torch', 'chain', 'rod', 'plant', 'ladder', 'vine', 'sign', 'banner', 'candle', 'crystal', 'lantern', 'bell']);
const HIGH: Partial<Record<Shape, number>> = { slab: 0.5, carpet: 0.12, bed: 0.55, path: 0.94, low: 0.75, chest: 0.88, campfire: 0.45, pot: 0.45 };

/** Draws a block the way an inventory shows it. */
export function drawBlock(c: HTMLCanvasElement, id: string) {
  const g = c.getContext('2d')!, S = c.width, b = block(itemBlock(id)); g.clearRect(0, 0, S, S); g.imageSmoothingEnabled = false;
  if (FLAT.has(b.shape)) { const p = S * 0.08; g.drawImage(tile(b.front ?? b.side), p, p, S - 2 * p, S - 2 * p); return; }
  const w = S * 0.44, h = w * 0.5, H = S * 0.5, cx = S / 2, top = S * 0.03;
  const box = (x0: number, z0: number, x1: number, z1: number, y0: number, y1: number) => {
    const P = (x: number, y: number, z: number): [number, number] => [cx + (x - z) * w, top + (x + z) * h + (1 - y) * H];
    const face = (o: [number, number], a: [number, number], d: [number, number], key: string, shade: number, sx: number, sy: number, sw: number, sh: number) => {
      g.save(); g.setTransform((a[0] - o[0]) / sw, (a[1] - o[1]) / sw, (d[0] - o[0]) / sh, (d[1] - o[1]) / sh, o[0], o[1]);
      g.drawImage(tile(key), sx, sy, sw, sh, 0, 0, sw + 0.15, sh + 0.15);
      if (shade) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = `rgba(12,16,34,${shade})`; g.fillRect(0, 0, sw + 0.15, sh + 0.15); }
      g.restore();
    };
    face(P(x0, y1, z1), P(x1, y1, z1), P(x0, y0, z1), b.front ?? b.side, 0.18, x0 * 16, (1 - y1) * 16, (x1 - x0) * 16, (y1 - y0) * 16);
    face(P(x1, y1, z1), P(x1, y1, z0), P(x1, y0, z1), b.side, 0.38, (1 - z1) * 16, (1 - y1) * 16, (z1 - z0) * 16, (y1 - y0) * 16);
    face(P(x0, y1, z0), P(x1, y1, z0), P(x0, y1, z1), b.top, 0, x0 * 16, z0 * 16, (x1 - x0) * 16, (z1 - z0) * 16);
  };
  if (b.shape === 'stairs') { box(0, 0, 1, 0.5, 0, 1); box(0, 0.5, 1, 1, 0, 0.5); }
  else if (b.shape === 'fence' || b.shape === 'wall') { const t = b.shape === 'wall' ? 0.25 : 0.375; box(0, 0.4, 0.3, 0.6, 0.2, 0.85); box(t, t, 1 - t, 1 - t, 0, 1); box(0.7, 0.4, 1, 0.6, 0.2, 0.85); }
  else if (b.shape === 'pot') box(0.3, 0.3, 0.7, 0.7, 0, 0.45);
  else box(0, 0, 1, 1, 0, HIGH[b.shape] ?? 1);
}
export function BlockIcon({ id, size = 32 }: { id: string; size?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => { drawBlock(ref.current!, id); }, [id]);
  return <canvas ref={ref} class="bicon" width={size * 2} height={size * 2} style={{ width: `${size}px`, height: `${size}px` }} aria-hidden="true" />;
}
