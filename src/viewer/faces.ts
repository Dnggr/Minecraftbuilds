/** Turns a build into faces. Kept apart from three.js so a worker can do it. */
import { block, TEXTURES } from '../engine/blocks';
import { key, type Cell } from '../engine/grid';
import type { Build } from '../engine/generate';
import { TEX_INDEX } from './textures';
import { model, type Box } from './shapes';

export interface Part { p: Float32Array; n: Int8Array; uv: Float32Array; d: Float32Array; c: Float32Array; l: Float32Array; i: Uint32Array }
export interface Faces { solid: Part; clear: Part }

const N = [[0, 0, -1], [1, 0, 0], [0, 0, 1], [-1, 0, 0], [0, 1, 0], [0, -1, 0]];
/** For each face: the two in-plane axes and the corner signs, wound to face outward. */
const FACE: [number, number, [number, number][]][] = [
  [0, 1, [[1, 0], [0, 0], [0, 1], [1, 1]]], [2, 1, [[1, 0], [0, 0], [0, 1], [1, 1]]], [0, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]],
  [2, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]], [0, 2, [[0, 1], [1, 1], [1, 0], [0, 0]]], [0, 2, [[0, 0], [1, 0], [1, 1], [0, 1]]],
];
const TRANSLUCENT = new Set(['glass', 'water']);

class Buf {
  p: number[] = []; n: number[] = []; uv: number[] = []; d: number[] = []; c: number[] = []; l: number[] = []; i: number[] = [];
  quad(pts: number[][], nrm: number[], uvs: number[][], order: number, layer: number, shades: number[], y: number, step: number, lit: number) {
    const o = this.p.length / 3;
    for (let k = 0; k < 4; k++) { this.p.push(pts[k][0], pts[k][1], pts[k][2]); this.n.push(nrm[0], nrm[1], nrm[2]); this.uv.push(uvs[k][0], uvs[k][1]); this.d.push(order, layer, shades[k], 0); this.c.push(y, step); this.l.push(lit); }
    // Split along the brighter diagonal so corner shading does not crease.
    if (shades[0] + shades[2] >= shades[1] + shades[3]) this.i.push(o, o + 1, o + 2, o, o + 2, o + 3); else this.i.push(o + 1, o + 2, o + 3, o + 1, o + 3, o);
  }
  pack(): Part { return { p: new Float32Array(this.p), n: new Int8Array(this.n), uv: new Float32Array(this.uv), d: new Float32Array(this.d), c: new Float32Array(this.c), l: new Float32Array(this.l), i: new Uint32Array(this.i) }; }
}

function lights(build: Build, map: Map<number, Cell>) {
  const lv = new Map<number, number>(), q: [number, number, number][][] = Array.from({ length: 16 }, () => []);
  for (const c of build.cells) { const l = block(c.b).light; if (l) { lv.set(key(c.x, c.y, c.z), l); q[l].push([c.x, c.y, c.z]); } }
  const [x0, , z0] = build.min, [x1, y1, z1] = build.max;
  for (let l = 15; l > 1; l--) for (const [x, y, z] of q[l]) {
    if (lv.get(key(x, y, z)) !== l) continue;
    for (const [a, b, c] of N) { const X = x + a, Y = y + b, Z = z + c; if (Y < 0 || Y > y1 + 1 || X < x0 - 3 || X > x1 + 3 || Z < z0 - 3 || Z > z1 + 3) continue; const k = key(X, Y, Z); if ((lv.get(k) ?? 0) >= l - 1) continue; const o = map.get(k); if (o && block(o.b).solid) continue; lv.set(k, l - 1); q[l - 1].push([X, Y, Z]); }
  }
  return lv;
}

export function facesOf(build: Build): Faces {
  const map = new Map<number, Cell>(); const order = new Map<number, number>();
  build.cells.forEach((c, i) => { map.set(key(c.x, c.y, c.z), c); order.set(key(c.x, c.y, c.z), i); });
  const get = (x: number, y: number, z: number) => map.get(key(x, y, z));
  const solid = (x: number, y: number, z: number) => { const c = get(x, y, z); return y < 0 || (!!c && block(c.b).solid); };
  const lv = lights(build, map);
  const op = new Buf(), tr = new Buf();
  build.cells.forEach((c, i) => {
    const d = block(c.b), m = model(c, get), st = c.step, full = d.shape === 'cube';
    const glowAll = d.light >= 7 && (d.shape === 'cube' || d.shape === 'rod');
    const raise = c.y === -1 ? 0.03 : 0;
    const own = (lv.get(key(c.x, c.y, c.z)) ?? 0) / 15;
    const face = (b: Box, f: number, buf: Buf, layer: number, glow: boolean) => {
      const [ax, ay, cs] = FACE[f], nrm = N[f], fix = nrm[0] ? 0 : nrm[1] ? 1 : 2, pos = nrm[fix] > 0;
      const pts: number[][] = [], uvs: number[][] = [], sh: number[] = [];
      for (const [p, q] of cs) {
        const v = [0, 0, 0]; v[ax] = p ? b.b[ax] : b.a[ax]; v[ay] = q ? b.b[ay] : b.a[ay]; v[fix] = pos ? b.b[fix] : b.a[fix];
        let s = v[ax] / 16, t = v[ay] / 16;
        if (f === 0 || f === 1) s = 1 - s; if (f === 4) t = 1 - t;
        t = 1 - t;
        // Logs on their side: turn the bark so the grain runs along the log.
        if (b.spin && ((b.spin === 1 && (f === 0 || f === 2 || f >= 4)) || (b.spin === 2 && (f === 1 || f === 3)))) [s, t] = [t, s];
        uvs.push([s, t]);
        let shade = 1;
        if (full && !glow) {
          const px = c.x + nrm[0], py = c.y + nrm[1], pz = c.z + nrm[2], da = [0, 0, 0], db = [0, 0, 0]; da[ax] = p ? 1 : -1; db[ay] = q ? 1 : -1;
          const s1 = solid(px + da[0], py + da[1], pz + da[2]), s2 = solid(px + db[0], py + db[1], pz + db[2]), s3 = solid(px + da[0] + db[0], py + da[1] + db[1], pz + da[2] + db[2]);
          shade = 1 - 0.13 * (s1 && s2 ? 3 : +s1 + +s2 + +s3);
        }
        sh.push(glow ? 2 : shade);
        pts.push([c.x + v[0] / 16, c.y + v[1] / 16 + raise, c.z + v[2] / 16]);
      }
      const lit = full ? (lv.get(key(c.x + nrm[0], c.y + nrm[1], c.z + nrm[2])) ?? 0) / 15 : Math.max(own, (lv.get(key(c.x + nrm[0], c.y + nrm[1], c.z + nrm[2])) ?? 0) / 15);
      buf.quad(pts, nrm, uvs, i, layer, sh, c.y, st, lit);
    };
    for (const b0 of m.boxes) {
      const b = c.y === -1 && (d.shape === 'path' || d.shape === 'water') ? { ...b0, b: [16, 16, 16] as [number, number, number] } : b0;
      for (let f = 0; f < 6; f++) {
        if (full && f < 4) { const k = key(c.x + N[f][0], c.y, c.z + N[f][2]), o = map.get(k); if (o && block(o.b).solid && o.step === st && order.get(k)! < i) continue; }
        if (d.shape === 'glass' || d.shape === 'water') { const o = get(c.x + N[f][0], c.y + N[f][1], c.z + N[f][2]); if (o && o.b === c.b) continue; }
        if (c.y === -1 && f !== 4) continue;
        let t = b.t ?? (f === 4 ? d.top : f === 5 ? d.bottom : d.side);
        if (b.front === f && d.front) t = d.front;
        if (b.spin && !b.t) { const end = b.spin === 1 ? f === 1 || f === 3 : f === 0 || f === 2; t = end ? d.top : d.side; }
        if (b.t === undefined && ['lantern', 'torch', 'campfire', 'low', 'lectern', 'brewing', 'candle', 'cauldron', 'grindstone', 'pot'].includes(d.shape) && !(d.shape === 'low' && f === 4)) t = d.side;
        const p = TEXTURES[t].p, glow = glowAll || (d.light >= 7 && (p === 'glow' || p === 'lava')) || t === 'flame';
        face(b, f, TRANSLUCENT.has(p) ? tr : op, TEX_INDEX[t], glow);
      }
    }
    if (m.cross) {
      const y0 = d.shape === 'pot' ? 0.3 : 0, layer = TEX_INDEX[m.cross], X = c.x, Y = c.y + y0, Z = c.z, uv = [[0, 1], [1, 1], [1, 0], [0, 0]];
      for (const [a, b, e, g] of [[0.12, 0.12, 0.88, 0.88], [0.12, 0.88, 0.88, 0.12], [0.88, 0.88, 0.12, 0.12], [0.88, 0.12, 0.12, 0.88]])
        op.quad([[X + a, Y, Z + b], [X + e, Y, Z + g], [X + e, Y + 1, Z + g], [X + a, Y + 1, Z + b]], [0, 1, 0], uv, i, layer, [1, 1, 1, 1], c.y, st, own);
    }
  });
  return { solid: op.pack(), clear: tr.pack() };
}
