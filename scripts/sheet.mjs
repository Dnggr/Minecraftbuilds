// Contact sheet for checking builds by eye: node scripts/sheet.mjs out.png style[,style] [type,type] [out|in]
import { createRequire } from 'node:module';
import { createServer } from 'vite';
const { chromium } = createRequire(import.meta.url)(process.env.PW || 'playwright');
const [, , out, styles, types, mode = 'out', vs = '0,1,2'] = process.argv;
const T = ['cottage', 'house', 'manor', 'tower', 'shop', 'tavern', 'smithy', 'library', 'temple', 'castle', 'barn', 'greenhouse', 'warehouse', 'lighthouse', 'apartments', 'mill'];
const srv = await createServer({ server: { port: 0 }, logLevel: 'error' }); await srv.listen();
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 1600, height: 200 } });
p.on('pageerror', (e) => console.log('ERR', e.message)); p.on('console', (m) => m.type() === 'error' && console.log(m.text().slice(0, 600)));
await p.goto(srv.resolvedUrls.local[0] + 'render.html'); await p.waitForFunction('window.ready');
const list = styles.split(',').flatMap((s) => (types && types !== 'all' ? types.split(',') : T).flatMap((t) => vs.split(',').map((v) => ({ style: s, type: t, v: +v, seed: 7 * (T.indexOf(t) * 3 + +v + 1) }))));
const urls = []; for (const id of list) urls.push([`${id.style} ${id.type} ${id.v}`, await p.evaluate(([i, m]) => window.shoot(i, 400, 300, m), [id, isNaN(+mode) ? mode : +mode])]);
await p.setContent(`<style>body{margin:0;display:grid;grid-template-columns:repeat(${Math.min(6, urls.length)},1fr);gap:2px;font:12px sans-serif}body{align-items:start}div{position:relative}img{width:100%;display:block}b{position:absolute;left:4px;top:4px;background:#fffc;padding:1px 4px}</style>` + urls.map(([n, u]) => `<div><b>${n}</b><img src="${u}"></div>`).join(''));
await p.waitForTimeout(200); await p.screenshot({ path: out, fullPage: true }); await b.close(); await srv.close();
