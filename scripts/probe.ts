import { generateRaw } from '../src/engine/generate';
import { STYLES } from '../src/engine/styles';
import { TYPES } from '../src/engine/plans';
const t0 = performance.now(); let n = 0, drop = 0; const err = new Map<string, number>(); const sizes: number[] = [];
const only = process.argv[2]?.split(',');
for (const s of STYLES.filter((q) => !only || only.includes(q.id))) for (const t of TYPES) for (let v = 0; v < 3; v++) {
  try { const b = generateRaw({ style: s.id, type: t.id, v, seed: 7 * (n + 1) }); n++; sizes.push(b.cells.length); if (b.dropped.length) { drop++; if (drop < 6) console.log(s.id, t.id, v, 'dropped', b.dropped.length, b.dropped.slice(0, 3).map((c) => `${c.b}@${c.x},${c.y},${c.z}`).join(' ')); } }
  catch (e) { const m = `${t.id} v${v}: ${(e as Error).message}`; err.set(m, (err.get(m) ?? 0) + 1); }
}
sizes.sort((a, b) => a - b);
console.log({ n, drop, ms: Math.round((performance.now() - t0) / Math.max(1, n)), min: sizes[0], med: sizes[sizes.length >> 1], max: sizes.at(-1) });
for (const [m, c] of err) console.log(c, m);
