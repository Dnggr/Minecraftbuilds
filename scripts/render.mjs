// Draws every picture on the site from the builds themselves: npm run render [-- style,type,...] or [-- front] for the front page only
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from './pw.mjs';
const only = process.argv[2]?.split(','), WORKERS = +(process.env.WORKERS || 4), out = 'public/renders';
mkdirSync(out, { recursive: true });
// Keep in step with FEATURED in src/engine/catalog.ts, which names one build per style.
const src = readFileSync('src/engine/catalog.ts', 'utf8'), picks = [...src.matchAll(/'(\w+)\/(\w+)\/(\d)'/g)];
const all = JSON.parse(readFileSync('src/data/catalog.json', 'utf8')), front = !only || only[0] === 'front', rows = all.filter((r) => !only || only.includes(r.style) || only.includes(r.type) || only.includes(r.slug));
const FEATURED = picks.map(([, s, t, v]) => all.find((r) => r.style === s && r.type === t && r.v === +v));
const jobs = rows.flatMap((r) => [[`${r.slug}`, r, 400, 300, 'out'], [`${r.slug}-inside`, r, 400, 300, 'in']]);
if (front) { const named = (slug) => all.find((x) => x.slug === slug); jobs.push(['hero', named('medieval-dragonfall-keep'), 960, 720, 'out', true], ['wonder-big', named('steampunk-the-walking-tea-house'), 960, 720, 'out']); const r = all.find((x) => x.style === 'japanese' && x.type === 'castle' && x.v === 1); for (const m of FEATURED) jobs.push([`style-${m.style}`, m, 480, 400, 'out', true]); for (const k of ['foundation', 'walls', 'outside', 'inside']) jobs.push([`how-${k}`, r, 480, 360, k === 'inside' ? 'in' : k]); }
const srv = await createServer({ server: { port: 0, watch: null, hmr: false }, logLevel: 'error' }); await srv.listen();
let done = 0; const t0 = Date.now();
await Promise.all(Array.from({ length: WORKERS }, async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage(); p.on('pageerror', (e) => { console.error(e.message); process.exitCode = 1; });
  await p.goto(srv.resolvedUrls.local[0] + 'render.html'); await p.waitForFunction('window.ready');
  for (let j; (j = jobs.shift());) {
    const [name, r, w, h, mode, whole] = j, url = await p.evaluate(([id, w, h, m, a]) => window.shoot(id, w, h, m, 0.82, a), [{ style: r.style, type: r.type, v: r.v, seed: r.seed }, w, h, mode, !!whole]);
    writeFileSync(`${out}/${name}.webp`, Buffer.from(url.split(',')[1], 'base64'));
    if (++done % 200 === 0) console.log(done, `${((Date.now() - t0) / 1000) | 0}s`);
  }
  await b.close();
}));
await srv.close(); console.log(`${done} pictures in ${((Date.now() - t0) / 1000) | 0}s`);
