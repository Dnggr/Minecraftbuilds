import { generateRaw, type Build } from '../src/engine/generate';
import { STYLES } from '../src/engine/styles';
import { TYPES } from '../src/engine/plans';
import { problemsOf } from '../tests/problems';

/** Works out the catalog rows for some styles and prints them as JSON. Called by scripts/catalog.mjs. */
const only = process.argv[2].split(',');
const shape = (b: Build & { shell: { door: { x: number; z: number } } }) => new Set(b.cells.filter((c) => c.y >= 0).map((c) => `${c.x - b.shell.door.x},${c.y},${c.z - b.shell.door.z},${c.b}`));
const alike = (a: Set<string>, b: Set<string>) => { let n = 0; for (const k of a) if (b.has(k)) n++; return n / (a.size + b.size - n); };
const rows = [];
for (const s of STYLES.filter((q) => only.includes(q.id))) {
  const seen: Set<string>[] = [];
  for (const [ti, t] of TYPES.entries()) for (let v = 0; v < 3; v++) {
    let seed = 0, b, sh, tries = 0;
    do {
      seed = (STYLES.indexOf(s) + 1) * 100000 + ti * 1000 + v * 100 + tries;
      b = generateRaw({ style: s.id, type: t.id, v, seed }); sh = shape(b);
    } while ((problemsOf(b).length || seen.some((o) => alike(o, sh!) > 0.8)) && ++tries < 30);
    if (tries >= 30) throw new Error(`No sound, distinct build for ${s.id} ${t.id} ${v}: ${problemsOf(b).join('; ')}`);
    seen.push(sh);
    const name = `${s.words[(ti * 3 + v * 5) % s.words.length]} ${s.nouns[t.id]}`;
    const blocks = b.materials.reduce((n, m) => n + m[1], 0);
    rows.push({
      slug: `${s.id}-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`, name, style: s.id, type: t.id, v, seed, w: b.size.w, h: b.size.h, d: b.size.d,
      blocks, steps: b.steps.length, kinds: b.materials.length, rooms: b.rooms.length, floors: Math.max(...b.shell.vols.map((q) => q.S)),
    });
  }
}
process.stdout.write(JSON.stringify(rows));
