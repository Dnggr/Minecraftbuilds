import { generateRaw } from '../src/engine/generate';
import { WONDERS, wondersOf } from '../src/engine/wonders';
import { problemsOf } from '../tests/problems';

/** Checks the wonders one by one while designing them: npx tsx scripts/wonder-check.ts [name part] */
for (const q of WONDERS) {
  if (process.argv[2] && !q.name.toLowerCase().includes(process.argv[2].toLowerCase()) && q.style !== process.argv[2]) continue;
  const t = Date.now();
  try {
    const b = generateRaw({ style: q.style, type: 'wonder', v: wondersOf(q.style).indexOf(q), seed: 7 }), ms = Date.now() - t;
    console.log(`${q.name}: ${b.cells.length} blocks, ${b.steps.length} steps, ${b.materials.length} kinds, ${b.size.w}x${b.size.h}x${b.size.d}, ${b.rooms.length} rooms, ${ms} ms, late ${b.late.length}, moved ${b.moved.length}, dropped ${b.dropped.length}`);
    for (const p of problemsOf(b)) console.log('   -', p);
    if (b.dropped.length) console.log('   dropped e.g.', b.dropped.slice(0, 6).map((c) => `${c.b}@${c.x},${c.y},${c.z}`).join(' '));
  } catch (e) { console.log(`${q.name}: ${(e as Error).message}`); }
}
