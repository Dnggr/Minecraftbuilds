// Uses the built site the way a person would: npm run build && npm run test:site
import { readFileSync, existsSync } from 'node:fs';
import { chromium } from './pw.mjs';
import { serve } from './serve.mjs';
const all = JSON.parse(readFileSync('src/data/catalog.json', 'utf8')), small = all.reduce((a, b) => (b.blocks < a.blocks ? b : a)), B = `/builds/${small.slug}`;
const srv = await serve(), b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const results = [], ok = (c, m) => { if (!c) throw new Error(m); };
async function check(name, opts, run) {
  const cx = await b.newContext({ viewport: { width: 1280, height: 800 }, ...opts }), p = await cx.newPage(), errs = [];
  p.setDefaultTimeout(20000);
  p.on('pageerror', (e) => errs.push(e.message)); p.on('response', (r) => { if (r.status() >= 400 && !name.startsWith('unknown')) errs.push(`${r.status()} ${r.url()}`); });
  try { await run(p, cx); ok(!errs.length, errs.slice(0, 3).join('; ')); results.push([true, name]); } catch (e) { results.push([false, name, e.message.split('\n')[0]]); }
  await cx.close();
}
const go = (p, u) => p.goto(srv.url + u), ready = (p) => p.waitForSelector('.stage.ready'), txt = (p, s) => p.locator(s).first().innerText();
const wide = (p) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const lists = [
  async () => {
    await check('front page builds live and links on', {}, async (p) => { await go(p, '/'); await ready(p); ok((await p.locator('.quilt a').count()) === 12, '12 styles'); await p.waitForFunction(() => /Step \d+ of/.test(document.querySelector('.hero-note span').textContent)); await p.click('.quilt a >> nth=4'); ok((await txt(p, 'h1')) === 'Brutalist builds', 'style page'); await p.goBack(); ok((await txt(p, 'h1')).startsWith('Build it'), 'back'); });
    await check('search, filter, empty result and reset', {}, async (p) => { await go(p, '/builds'); ok((await txt(p, '.count')).includes(`${all.length} builds`), 'count'); await p.fill('input[type=search]', 'viking castle'); ok((await txt(p, '.count')).includes('3 builds'), await txt(p, '.count')); await p.reload(); ok((await p.inputValue('input[type=search]')) === 'viking castle', 'kept in address'); await p.fill('input[type=search]', 'zzzz'); ok((await txt(p, '.empty')).includes('zzzz'), 'says so'); await p.click('text=Clear filters'); ok((await p.locator('.card').count()) === 48, 'reset'); await p.selectOption('.pick select >> nth=0', 'gothic'); await p.selectOption('.pick select >> nth=1', 'tavern'); ok((await p.locator('.card').count()) === 3, 'filters'); });
    await check('show more, then back to the same place', {}, async (p) => { await go(p, '/builds'); await p.click('.more'); ok((await p.locator('.card').count()) === 96, '96'); await p.locator('.card-link').nth(80).click(); await p.waitForSelector('.guide'); await p.goBack(); await p.waitForFunction(() => scrollY > 2000); ok((await p.locator('.card').count()) === 96, 'still 96'); });
    await check('save from a card and find it again', {}, async (p) => { await go(p, '/saved'); ok((await txt(p, '.empty')).includes('Nothing saved'), 'empty'); await go(p, '/builds'); await p.click('.card .save >> nth=2'); await p.click('nav >> text=Saved'); ok((await p.locator('.card').count()) === 1, 'saved'); await p.reload(); ok((await p.locator('.card').count()) === 1, 'after reload'); });
  },
  async () => {
    await check('plays a step, moves on, keeps the place', {}, async (p) => {
      await go(p, B); await ready(p); await p.click('text=Start building'); await p.waitForFunction(() => location.search === '?step=1'); await p.waitForFunction(() => document.querySelector('.play').textContent !== 'Pause');
      await p.keyboard.press('ArrowRight'); await p.waitForFunction(() => location.search === '?step=2'); await p.keyboard.press('ArrowLeft'); await p.waitForFunction(() => location.search === '?step=1'); await p.click('text=Next step'); await p.waitForFunction(() => location.search === '?step=2');
      await go(p, B); await ready(p); await p.click('text=Continue at step 2'); ok((await txt(p, '.phase')).includes('step 2'), 'resumed'); });
    await check('plays the whole build to the end', {}, async (p) => { p.setDefaultTimeout(110000); await go(p, B); await ready(p); await p.click('text=4×'); await p.click('.play'); await p.waitForSelector('.finished'); ok(!(await p.evaluate(() => location.search)), 'address clean'); });
    await check('ticks materials and keeps them', {}, async (p) => { await go(p, B); await p.click('.mats label >> nth=1'); ok((await txt(p, '.hint')).includes('1 of'), 'counted'); await p.reload(); ok(await p.isChecked('.mats input >> nth=1'), 'kept'); });
  },
  async () => {
    await check('odd step numbers in the address', {}, async (p) => { await go(p, `${B}?step=9999`); await p.waitForSelector('.step'); ok((await txt(p, '.phase')).includes(`step ${small.steps} of ${small.steps}`), 'clamped'); await go(p, `${B}?step=banana`); await p.waitForSelector('.over'); });
    await check('unknown addresses', {}, async (p) => { const r = await go(p, '/builds/no-such-build'); ok(r.status() === 404, 'status'); ok((await txt(p, 'h1')).includes('no build'), 'message'); await go(p, '/nowhere/%E0%A4%A'); ok((await txt(p, 'h1')).startsWith('There is no'), 'broken address'); });
    await check('damaged and blocked storage', {}, async (p) => { await p.addInitScript(() => localStorage.setItem('blockwright', '{"saved":[7,"gone-build"],"step":"x"')); await go(p, '/saved'); ok((await txt(p, '.empty')).includes('Nothing'), 'damaged'); const q = await p.context().newPage(); await q.addInitScript(() => Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } })); await go(q, '/builds'); await q.click('.card .save >> nth=0'); await q.click('nav >> text=Saved'); ok((await q.locator('.card').count()) === 1, 'works from memory'); });
    await check('no WebGL still teaches', {}, async (p) => { await p.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { return /webgl/.test(t) ? null : g.call(this, t, ...a); }; }); await go(p, B); await p.waitForSelector('.nogl'); await p.click('text=Start building'); ok((await txt(p, '.step h1')).length > 3, 'step'); ok(await p.locator('.plan canvas').isVisible(), 'grid'); await p.click('text=Next step'); await p.waitForFunction(() => location.search === '?step=2'); });
    await check('look inside lifts the roof', {}, async (p) => { await go(p, B); await ready(p); await p.click('text=Look inside'); await p.waitForSelector('text=Roof on'); });
  },
  async () => {
    const phone = { viewport: { width: 375, height: 700 }, isMobile: true, hasTouch: true };
    await check('phone: nothing spills sideways', phone, async (p) => { for (const u of ['/', '/builds', B, `${B}?step=3`, '/saved', '/nope']) { await go(p, u).catch(() => {}); await p.waitForTimeout(500); ok((await wide(p)) <= 0, `${u} is ${await wide(p)}px too wide`); if (u === '/saved') break; } });
    await check('phone: steps by touch, view stays in sight', phone, async (p) => { await go(p, `${B}?step=2`); await ready(p); await p.locator('.step .btn >> text=Next step').tap(); await p.waitForFunction(() => location.search === '?step=3'); await p.waitForTimeout(400); const y = await p.evaluate(() => document.querySelector('.left').getBoundingClientRect().top); ok(y >= -1 && y < 70, `view at ${y}`); ok(await p.locator('.step h1').isVisible(), 'title'); });
    await check('reduced motion', { reducedMotion: 'reduce' }, async (p) => { await go(p, '/'); await ready(p); await p.waitForTimeout(1200); ok(!/Step \d/.test(await txt(p, '.hero-note')), 'hero stays still'); await go(p, `${B}?step=1`); await ready(p); await p.click('text=Replay this step'); });
    await check('every picture exists', {}, async () => { const gone = all.flatMap((m) => [m.slug, `${m.slug}-inside`]).filter((s) => !existsSync(`dist/renders/${s}.webp`)); ok(!gone.length, `${gone.length} missing, such as ${gone[0]}`); });
    await check('every control has a name', {}, async (p) => { for (const u of ['/', '/builds', B, `${B}?step=2`]) { await go(p, u); await p.waitForTimeout(700); const bad = await p.evaluate(() => [...document.querySelectorAll('button,a,select,input')].filter((e) => !(e.textContent.trim() || e.getAttribute('aria-label') || e.closest('label'))).map((e) => e.outerHTML.slice(0, 90))); ok(!bad.length, bad[0]); } });
  },
];
await Promise.all(lists.map((l) => l()));
await b.close(); srv.close();
for (const [good, n, why] of results) console.log(good ? 'ok  ' : 'FAIL', n, why ? `- ${why}` : '');
console.log(`${results.filter((r) => r[0]).length} of ${results.length} passed`); if (results.some((r) => !r[0])) process.exitCode = 1;
