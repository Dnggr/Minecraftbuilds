// Rebuilds src/data/catalog.json. Run it after any change to the engine: npm run catalog
import { execFile } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { promisify } from 'node:util';
const run = promisify(execFile);
const groups = ['medieval,steampunk,cyberpunk', 'modern,brutalist,japanese', 'gothic,fantasy,nordic', 'desert,classical,tropical'];
const rows = (await Promise.all(groups.map((g) => run('npx', ['tsx', 'scripts/catalog-part.ts', g], { maxBuffer: 1e8 })))).flatMap((r) => JSON.parse(r.stdout));
// The one-off wonders go last, and do not shift what counts as hard among the ordinary builds.
const wonder = (r) => r.type === 'wonder'; rows.sort((a, b) => wonder(a) - wonder(b));
const score = (r) => r.blocks * (1 + r.kinds / 80) + r.steps * 45;
const s = rows.filter((r) => !wonder(r)).map(score).sort((a, b) => a - b), cut = [0.22, 0.5, 0.8].map((q) => s[Math.floor(s.length * q)]);
for (const r of rows) {
  r.level = Math.max(wonder(r) ? 2 : 0, cut.filter((c) => score(r) >= c).length);
  r.size = r.blocks < 4500 ? 0 : r.blocks < 6000 ? 1 : r.blocks < 8500 ? 2 : 3;
}
writeFileSync('src/data/catalog.json', '[\n' + rows.map((r) => JSON.stringify(r)).join(',\n') + '\n]\n');
console.log(rows.length, 'builds;', new Set(rows.map((r) => r.slug)).size, 'unique slugs; levels', [0, 1, 2, 3].map((l) => rows.filter((r) => r.level === l).length), 'sizes', [0, 1, 2, 3].map((l) => rows.filter((r) => r.size === l).length));
