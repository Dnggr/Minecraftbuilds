import { CATALOG } from '../src/engine/catalog';
import { generateRaw } from '../src/engine/generate';
import { problemsOf } from '../tests/problems';

/** Checks every ordinary build in the catalog and lists what is wrong: npx tsx scripts/all-check.ts [part] [parts] */
const part = +(process.argv[2] ?? 0), parts = +(process.argv[3] ?? 1); let bad = 0, n = 0;
for (const [i, m] of CATALOG.entries()) if (i % parts === part && m.type !== 'wonder') { n++; const p = problemsOf(generateRaw(m)); if (p.length) { bad++; console.log(m.slug, '|', p.slice(0, 3).join(' | ')); } }
console.log(`${n} builds, ${bad} with problems`);
