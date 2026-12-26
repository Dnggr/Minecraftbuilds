import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { CATALOG, LEVELS } from '../src/engine/catalog';
import { TYPES } from '../src/engine/plans';
import { STYLES, styleById } from '../src/engine/styles';

/** One HTML file per page, so links shared elsewhere show the right title and picture, and search engines have something to read. */
const base = (process.env.SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : '')).replace(/\/$/, '');
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const shell = readFileSync('dist/index.html', 'utf8');
function page(file: string, path: string | null, title: string, about: string, img: string, body: string) {
  const head = [path === null ? '<meta name="robots" content="noindex">' : '', base && path !== null ? `<link rel="canonical" href="${base}${path}">` : '', `<meta property="og:title" content="${esc(title)}">`, `<meta property="og:description" content="${esc(about)}">`, `<meta property="og:type" content="website">`, `<meta property="og:image" content="${base}${img}">`, '<meta name="twitter:card" content="summary_large_image">'].filter(Boolean).join('\n');
  const html = shell.replace(/<title>.*?<\/title>/, () => `<title>${esc(title)}</title>`).replace(/<meta name="description"[^>]*>/, () => `<meta name="description" content="${esc(about)}">`).replace('<!--head-->', () => head).replace('<!--body-->', () => body);
  writeFileSync(`dist/${file}`, html);
}
mkdirSync('dist/builds', { recursive: true });
const cover = `/renders/${CATALOG[0].slug}.webp`, n = CATALOG.length;
for (const m of CATALOG) {
  const s = styleById(m.style), t = TYPES.find((x) => x.id === m.type)!, kind = `${s.name.toLowerCase()} ${t.label.toLowerCase()}`;
  const about = `Build ${m.name}, a ${kind} for Minecraft, in ${m.steps} animated steps. ${m.blocks.toLocaleString('en-US')} blocks on a ${m.w} by ${m.d} plot, furnished inside. Level: ${LEVELS[m.level].toLowerCase()}.`;
  page(`builds/${m.slug}.html`, `/builds/${m.slug}`, `${m.name}, a ${kind} in ${m.steps} steps | Blockwright`, about, `/renders/${m.slug}.webp`, `<main class="wrap"><h1>${esc(m.name)}</h1><p>${esc(about)}</p><img src="/renders/${m.slug}.webp" width="400" height="300" alt="${esc(m.name)}"></main>`);
}
page('builds.html', '/builds', 'All builds | Blockwright', `Browse ${n} Minecraft buildings by style, type, size and difficulty.`, cover, `<main class="wrap"><h1>All builds</h1>${STYLES.map((s) => `<h2>${s.name}</h2><ul>${CATALOG.filter((m) => m.style === s.id).map((m) => `<li><a href="/builds/${m.slug}">${esc(m.name)}</a></li>`).join('')}</ul>`).join('')}</main>`);
page('saved.html', null, 'Saved builds | Blockwright', 'Builds saved in this browser.', cover, '');
page('404.html', null, 'Not found | Blockwright', 'There is no page at this address.', cover, '<main class="wrap"><h1>There is no page at this address</h1><p><a href="/builds">Browse all builds</a></p></main>');
page('index.html', '/', `Blockwright: ${n} Minecraft builds, step by step`, `${n} Minecraft buildings in ${STYLES.length} styles, taught one step at a time from foundation to furniture, with animated 3D models and block counts.`, cover, `<main class="wrap"><h1>Build it block by block</h1><p>${n} Minecraft buildings in ${STYLES.length} styles.</p><p><a href="/builds">Browse all builds</a></p></main>`);
if (base) {
  writeFileSync('dist/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${['/', '/builds', ...CATALOG.map((m) => `/builds/${m.slug}`)].map((p) => `<url><loc>${base}${p}</loc></url>`).join('\n')}\n</urlset>\n`);
  writeFileSync('dist/robots.txt', `User-agent: *\nAllow: /\nSitemap: ${base}/sitemap.xml\n`);
}
console.log(`${n + 4} pages written${base ? ` for ${base}` : '. Set SITE_URL for absolute links and a sitemap'}`);
