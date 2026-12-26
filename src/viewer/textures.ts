import { TEXTURES } from '../engine/blocks';

/** Original 16 by 16 textures, drawn by code from a recipe name and two or three colours. */
type RGB = [number, number, number];
const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
export const TEX_KEYS = Object.keys(TEXTURES);
export const TEX_INDEX: Record<string, number> = Object.fromEntries(TEX_KEYS.map((k, i) => [k, i]));

class Pad {
  d = new Uint8ClampedArray(16 * 16 * 4);
  constructor(private s: number) {}
  rnd() { this.s = (Math.imul(this.s, 1664525) + 1013904223) >>> 0; return this.s / 4294967296; }
  px(x: number, y: number, c: RGB, k = 1, a = 255) { const i = (((y % 16) + 16) % 16) * 64 + (((x % 16) + 16) % 16) * 4; this.d[i] = c[0] * k; this.d[i + 1] = c[1] * k; this.d[i + 2] = c[2] * k; this.d[i + 3] = a; }
  fill(c: RGB, j = 0.04, a = 255) { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) this.px(x, y, c, 1 + (this.rnd() - 0.5) * 2 * j, a); }
  rect(x: number, y: number, w: number, h: number, c: RGB, j = 0.03, a = 255) { for (let b = y; b < y + h; b++) for (let q = x; q < x + w; q++) this.px(q, b, c, 1 + (this.rnd() - 0.5) * 2 * j, a); }
  frame(x: number, y: number, w: number, h: number, c: RGB) { this.rect(x, y, w, 1, c); this.rect(x, y + h - 1, w, 1, c); this.rect(x, y, 1, h, c); this.rect(x + w - 1, y, 1, h, c); }
}
const mixc = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

const PAINT: Record<string, (p: Pad, c: RGB[]) => void> = {
  noise(p, [a, b]) { p.fill(a, 0.05); for (let i = 0; i < 46; i++) { const x = p.rnd() * 16 | 0, y = p.rnd() * 16 | 0; p.px(x, y, b); if (p.rnd() < 0.5) p.px(x + 1, y, b); } },
  noise1(p, [a, b]) { p.fill(a, 0.015); for (let i = 0; i < 18; i++) p.px(p.rnd() * 16 | 0, p.rnd() * 16 | 0, b); },
  planks(p, [a, b]) { for (let r = 0; r < 4; r++) { const k = 0.95 + p.rnd() * 0.1; for (let y = 0; y < 4; y++) for (let x = 0; x < 16; x++) p.px(x, r * 4 + y, a, k * (0.96 + p.rnd() * 0.07)); for (let i = 0; i < 3; i++) { const x = p.rnd() * 12 | 0, y = r * 4 + (p.rnd() * 3 | 0); for (let q = 0; q < 4; q++) p.px(x + q, y, mixc(a, b, 0.4)); } p.rect(0, r * 4 + 3, 16, 1, b); const s = (r * 7 + 3) % 16; p.rect(s, r * 4, 1, 3, b); } },
  basket(p, [a, b]) { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const h = ((x >> 2) + (y >> 2)) % 2; const e = h ? y % 4 === 3 : x % 4 === 3; p.px(x, y, e ? b : a, 0.95 + p.rnd() * 0.1); } },
  bark(p, [a, b]) { for (let x = 0; x < 16; x++) { const k = 0.82 + ((x * 37) % 5) * 0.08; for (let y = 0; y < 16; y++) p.px(x, y, a, k * (0.94 + p.rnd() * 0.12)); } for (let i = 0; i < 9; i++) { const x = p.rnd() * 16 | 0, y = p.rnd() * 16 | 0; for (let q = 0; q < 4; q++) p.px(x, y + q, mixc(a, b, 0.6), 0.8); } },
  birchbark(p, [a]) { p.fill(a, 0.04); for (let i = 0; i < 9; i++) { const x = p.rnd() * 14 | 0, y = p.rnd() * 16 | 0, w = 2 + (p.rnd() * 3 | 0); p.rect(x, y, w, 1, [52, 50, 46]); } },
  grain(p, [a, b]) { for (let x = 0; x < 16; x++) { const k = 0.93 + ((x * 29) % 7) * 0.02; for (let y = 0; y < 16; y++) p.px(x, y, a, k * (0.97 + p.rnd() * 0.05)); } for (let i = 0; i < 6; i++) { const x = p.rnd() * 16 | 0, y = p.rnd() * 16 | 0; for (let q = 0; q < 5; q++) p.px(x, y + q, mixc(a, b, 0.45)); } },
  rings(p, [a, b]) { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const d = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5)) | 0; p.px(x, y, d >= 7 ? b : d % 2 ? mixc(a, b, 0.32) : a, 0.96 + p.rnd() * 0.07); } },
  cobble(p, [a, b, c]) { p.fill(b, 0.05); const s = [[0, 0, 5, 4], [6, 0, 4, 3], [11, 0, 5, 5], [0, 5, 4, 5], [5, 4, 5, 5], [11, 6, 4, 4], [0, 11, 6, 4], [7, 10, 4, 5], [12, 11, 4, 4]]; for (const [x, y, w, h] of s) { p.rect(x, y, w, h, a, 0.06); p.rect(x, y, w - 1, 1, c ?? a); p.px(x + w - 1, y + h - 1, b); } },
  bricks(p, [a, m, d]) { p.fill(m, 0.04); for (let r = 0; r < 4; r++) for (let i = -1; i < 2; i++) { const x = i * 8 + (r % 2 ? 4 : 0), c = p.rnd() < 0.4 ? d : a; for (let y = 0; y < 3; y++) for (let q = 0; q < 7; q++) if (x + q >= 0 && x + q < 16) p.px(x + q, r * 4 + y, c, 0.95 + p.rnd() * 0.1); if (r % 2 && i === 1) for (let y = 0; y < 3; y++) for (let q = 0; q < 3; q++) p.px(q, r * 4 + y, c, 0.97); } },
  bricks2(p, [a, m, l]) { p.fill(a, 0.05); for (const [x, y, w, h] of [[0, 0, 16, 7], [0, 8, 7, 7], [8, 8, 8, 7]]) { p.rect(x, y, w, 1, l); p.rect(x, y + h, w, 1, m); p.rect(x + w - 1, y, 1, h, m); } },
  tiles(p, [a, m, l]) { p.fill(a, 0.04); for (let y = 0; y < 16; y += 8) for (let x = 0; x < 16; x += 8) { p.rect(x, y, 7, 1, l); p.rect(x, y + 7, 8, 1, m); p.rect(x + 7, y, 1, 8, m); } },
  panel(p, [a, m, l]) { p.fill(a, 0.025); p.rect(0, 0, 16, 1, l ?? a); p.rect(0, 0, 1, 16, l ?? a); p.rect(0, 15, 16, 1, m); p.rect(15, 0, 1, 16, m); },
  sandstone(p, [a, b, l]) { p.fill(a, 0.03); p.rect(0, 0, 16, 2, l); p.rect(0, 3, 16, 1, b); for (let i = 0; i < 4; i++) p.rect(p.rnd() * 10 | 0, 5 + i * 2, 5, 1, mixc(a, b, 0.5)); p.rect(0, 13, 16, 1, b); p.rect(0, 14, 16, 2, l); },
  chisel(p, [a, m, l]) { p.fill(a, 0.03); p.frame(0, 0, 16, 16, m); p.frame(2, 2, 12, 12, l); p.frame(4, 4, 8, 8, m); p.rect(6, 6, 4, 4, l); p.rect(7, 7, 2, 2, m); },
  metal(p, [a, m, l]) { p.fill(a, 0.02); p.rect(0, 0, 16, 1, l); p.rect(0, 0, 1, 16, l); p.rect(0, 15, 16, 1, m); p.rect(15, 0, 1, 16, m); for (let i = 0; i < 4; i++) for (let q = 0; q < 4; q++) p.px(3 + i * 3 + q, 12 - q - (i % 2) * 5, l); },
  crystal(p, [a, m, l]) { p.fill(a, 0.05); for (let i = 0; i < 8; i++) { const x = p.rnd() * 13 | 0, y = p.rnd() * 12 | 0, c = i % 2 ? l : m; for (let q = 0; q < 4; q++) p.rect(x, y + q, 4 - q, 1, c); } },
  speck(p, [a, b]) { p.fill(a, 0.06); for (let i = 0; i < 20; i++) p.px(p.rnd() * 16 | 0, p.rnd() * 16 | 0, b); },
  glow(p, [a, b]) { p.fill(a, 0.03); p.frame(0, 0, 16, 16, mixc(a, b, 0.75)); for (let i = 0; i < 14; i++) p.px(2 + p.rnd() * 12 | 0, 2 + p.rnd() * 12 | 0, mixc(a, b, 0.5)); p.frame(4, 4, 8, 8, mixc(a, b, 0.25)); },
  flute(p, [a, b]) { p.fill(a, 0.02); for (let x = 1; x < 16; x += 4) { p.rect(x, 0, 1, 16, b); p.rect(x + 1, 0, 1, 16, mixc(a, b, 0.4)); } },
  grassside(p, [a, g]) { p.fill(a, 0.1); for (let x = 0; x < 16; x++) { const h = 3 + (p.rnd() * 3 | 0); p.rect(x, 0, 1, h, g, 0.1); } },
  hay(p, [a, b]) { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.px(x, y, p.rnd() < 0.3 ? mixc(a, b, 0.5) : a, 0.92 + p.rnd() * 0.16); p.rect(0, 4, 16, 1, b); p.rect(0, 11, 16, 1, b); },
  farmland(p, [a, b]) { p.fill(a, 0.08); for (let y = 1; y < 16; y += 4) p.rect(0, y, 16, 2, b, 0.08); },
  wool(p, [a, b]) { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.px(x, y, (x + y * 2) % 4 === 0 ? b : a, 0.97 + p.rnd() * 0.05); },
  bedtop(p, [a, w]) { p.fill(a, 0.03); p.rect(0, 0, 16, 2, w); p.rect(0, 14, 16, 1, mixc(a, [0, 0, 0], 0.2)); },
  banner(p, [a, l]) { p.fill(a, 0.03); p.rect(7, 2, 2, 10, l); p.rect(4, 6, 8, 2, l); p.rect(0, 14, 3, 2, a, 0, 0); p.rect(6, 15, 4, 1, a, 0, 0); p.rect(13, 14, 3, 2, a, 0, 0); },
  glass(p, [a, l]) { p.fill(a, 0.01, 88); p.frame(0, 0, 16, 16, l); for (let i = 0; i < 4; i++) { p.px(3 + i, 6 - i, l, 1, 200); p.px(9 + i, 13 - i, l, 1, 170); } for (let i = 0; i < 16; i++) for (const [x, y] of [[i, 0], [i, 15], [0, i], [15, i]]) p.px(x, y, l, 0.92, 235); },
  bars(p, [a, b]) { p.fill(a, 0, 0); for (let x = 1; x < 16; x += 4) p.rect(x, 0, 2, 16, x % 8 === 1 ? a : b); p.rect(0, 2, 16, 1, b); p.rect(0, 13, 16, 1, b); },
  grate(p, [a, b]) { p.fill(a, 0, 0); for (let i = 0; i < 16; i += 5) { p.rect(i, 0, 1, 16, b); p.rect(0, i, 16, 1, a); } p.frame(0, 0, 16, 16, a); },
  ladder(p, [a, b]) { p.fill(a, 0, 0); p.rect(2, 0, 2, 16, a); p.rect(12, 0, 2, 16, a); for (let y = 1; y < 16; y += 4) { p.rect(1, y, 14, 2, a); p.rect(1, y + 1, 14, 1, b); } },
  vine(p, [a, b]) { p.fill(a, 0, 0); for (let i = 0; i < 62; i++) { const x = p.rnd() * 16 | 0, y = p.rnd() * 16 | 0; p.px(x, y, p.rnd() < 0.5 ? a : b); p.px(x + 1, y, a); p.px(x, y + 1, b); } },
  leaves(p, [a, b]) { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const q = p.rnd(); p.px(x, y, q < 0.45 ? b : a, 0.86 + p.rnd() * 0.3, q > 0.93 ? 0 : 255); } },
  blossom(p, [a, f]) { PAINT.leaves(p, [a, mixc(a, [0, 0, 0], 0.25)]); for (let i = 0; i < 16; i++) { const x = p.rnd() * 16 | 0, y = p.rnd() * 16 | 0; p.px(x, y, f); p.px(x + 1, y, f, 1.1); } },
  door(p, [a, b]) { PAINT.planks(p, [a, b]); p.frame(0, 0, 16, 16, b); p.frame(3, 3, 10, 5, b); p.rect(4, 4, 8, 3, mixc(a, [255, 255, 255], 0.15)); p.rect(13, 9, 1, 2, [40, 40, 44]); },
  trapdoor(p, [a, b]) { PAINT.planks(p, [a, b]); p.frame(0, 0, 16, 16, b); p.frame(1, 1, 14, 14, a); p.rect(4, 4, 3, 3, b); p.rect(9, 4, 3, 3, b); p.rect(4, 9, 3, 3, b); p.rect(9, 9, 3, 3, b); },
  chestside(p, [a, b]) { p.fill(a, 0.05); p.frame(0, 0, 16, 16, b); p.rect(0, 5, 16, 1, b); },
  chestfront(p, [a, b, c]) { PAINT.chestside(p, [a, b]); p.rect(7, 4, 2, 4, c); },
  crafting(p, [a, b]) { p.fill(a, 0.05); p.frame(0, 0, 16, 16, b); p.rect(3, 4, 4, 1, b); p.rect(4, 5, 2, 7, b); p.rect(9, 4, 4, 3, b); p.rect(10, 7, 1, 6, b); },
  grid3(p, [a, b]) { p.fill(a, 0.05); p.frame(0, 0, 16, 16, b); for (const i of [5, 10]) { p.rect(i, 2, 1, 12, b); p.rect(2, i, 12, 1, b); } },
  furnace(p, [a, d, m]) { p.fill(a, 0.06); p.frame(0, 0, 16, 16, m); p.rect(4, 8, 8, 6, d); p.rect(5, 11, 6, 3, [226, 118, 34], 0.15); p.rect(6, 12, 4, 2, [250, 206, 88]); p.rect(3, 3, 10, 2, d); },
  barrel(p, [a, b]) { PAINT.grain(p, [a, b]); p.rect(0, 2, 16, 1, [92, 92, 96]); p.rect(0, 13, 16, 1, [92, 92, 96]); for (let x = 3; x < 16; x += 4) p.rect(x, 0, 1, 16, b); },
  books(p, [a, b]) { p.fill(a, 0.05); for (const y of [1, 9]) { p.rect(0, y, 16, 6, mixc(b, [0, 0, 0], 0.4)); const cs: RGB[] = [[146, 52, 44], [58, 92, 142], [92, 122, 58], [172, 138, 62], [112, 66, 128], [196, 186, 162]]; let x = 0; while (x < 16) { const w = 1 + (p.rnd() * 2 | 0), h = 4 + (p.rnd() * 2.9 | 0); p.rect(x, y + 6 - h, Math.min(w, 16 - x), h, cs[p.rnd() * 6 | 0]); x += w; } } p.rect(0, 0, 16, 1, b); p.rect(0, 7, 16, 2, a); p.rect(0, 15, 16, 1, b); },
  loom(p, [a, w]) { p.fill(a, 0.05); p.rect(3, 3, 10, 10, w); for (let x = 3; x < 13; x += 2) p.rect(x, 3, 1, 10, mixc(w, a, 0.3)); },
  map(p, [a, b]) { p.fill(a, 0.03); p.rect(3, 3, 5, 4, b, 0.1); p.rect(8, 8, 5, 4, b, 0.1); for (let i = 0; i < 10; i++) p.px(3 + i, 11 - (i >> 1), [150, 60, 48]); },
  enchant(p, [a, b]) { p.fill(a, 0.05); p.frame(0, 0, 16, 16, [30, 20, 44]); for (const [x, y] of [[1, 1], [13, 1], [1, 13], [13, 13]]) p.rect(x, y, 2, 2, b); p.rect(5, 6, 6, 4, [236, 228, 206]); p.rect(8, 6, 1, 4, [120, 90, 70]); },
  water(p, [a, l]) { p.fill(a, 0.05, 190); for (let i = 0; i < 9; i++) p.rect(p.rnd() * 12 | 0, p.rnd() * 16 | 0, 4, 1, l, 0.02, 210); },
  lava(p, [a, l]) { p.fill(a, 0.08); for (let i = 0; i < 12; i++) { const x = p.rnd() * 16 | 0, y = p.rnd() * 16 | 0, w = 2 + (p.rnd() * 4 | 0); p.rect(x, y, w, 1, l, 0.05); p.rect(x + 1, y + 1, w - 1, 1, mixc(a, l, 0.5), 0.05); } },
  flower(p, [c, g]) { p.fill(g, 0, 0); p.rect(7, 7, 1, 9, g); p.px(8, 11, g); p.px(9, 10, g); p.px(6, 12, g); p.rect(6, 3, 4, 4, c, 0.08); p.rect(7, 2, 2, 6, c, 0.08); p.rect(5, 4, 6, 2, c, 0.08); p.rect(7, 4, 2, 2, mixc(c, [255, 230, 120], 0.6)); },
  grassy(p, [a, b]) { p.fill(a, 0, 0); for (let x = 1; x < 15; x += 2) { const h = 5 + (p.rnd() * 9 | 0); for (let y = 0; y < h; y++) p.px(x + (y > h * 0.6 ? (x % 4 === 1 ? 1 : 0) : 0), 15 - y, y > h * 0.7 ? a : b, 0.95 + p.rnd() * 0.1); } },
  reed(p, [a, b]) { p.fill(a, 0, 0); p.rect(6, 0, 4, 16, a, 0.05); for (let y = 3; y < 16; y += 5) p.rect(6, y, 4, 1, b); p.rect(9, 0, 1, 16, b); p.rect(3, 4, 3, 1, a); p.rect(10, 9, 3, 1, a); },
  spots(p, [a, w]) { p.fill(a, 0.04); for (const [x, y, r] of [[2, 2, 3], [10, 4, 4], [4, 10, 4], [12, 12, 2]]) p.rect(x, y, r, r, w); },
  jack(p, [a, l]) { PAINT.flute(p, [a, mixc(a, [0, 0, 0], 0.25)]); p.rect(3, 5, 3, 3, l); p.rect(10, 5, 3, 3, l); p.rect(4, 10, 8, 2, l); },
  server(p, [a, l]) { p.fill(a, 0.04); for (let y = 2; y < 15; y += 4) { p.rect(1, y, 14, 2, [28, 28, 32]); p.px(3, y, l); p.px(5, y, [70, 210, 110]); p.px(12, y + 1, [80, 170, 240]); } },
  target(p, [w, r]) { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const d = Math.hypot(x - 7.5, y - 7.5); p.px(x, y, d < 2 || (d > 4 && d < 6) ? r : w, 0.97 + p.rnd() * 0.05); } },
};

const memo = new Map<string, Uint8ClampedArray>();
export function paint(key: string): Uint8ClampedArray {
  let d = memo.get(key);
  if (!d) {
    const t = TEXTURES[key], fn = PAINT[t.p];
    if (!fn) throw new Error(`No painter "${t.p}"`);
    const pad = new Pad(hash(key));
    fn(pad, t.c.map(hex));
    d = pad.d;
    memo.set(key, d);
  }
  return d;
}
export function averageColour(key: string): string {
  const d = paint(key); let r = 0, g = 0, b = 0, n = 0;
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 60) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; }
  return `rgb(${(r / n) | 0},${(g / n) | 0},${(b / n) | 0})`;
}
