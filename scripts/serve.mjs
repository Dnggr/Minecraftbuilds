// Serves dist/ the way the host does: clean addresses, and 404.html with a real 404 status.
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2', '.woff': 'font/woff', '.xml': 'application/xml' };
export function serve(port = 0) {
  const s = createServer((q, r) => {
    let p; try { p = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)); } catch { p = '/404'; }
    const f = [p === '/' ? '/index.html' : p, `${p}.html`].map((x) => join('dist', x)).find((x) => existsSync(x) && statSync(x).isFile());
    r.writeHead(f ? 200 : 404, { 'content-type': TYPE[extname(f ?? '404.html')] ?? 'application/octet-stream' }); r.end(readFileSync(f ?? 'dist/404.html'));
  });
  return new Promise((ok) => s.listen(port, () => ok({ url: `http://localhost:${s.address().port}`, close: () => s.close() })));
}
if (process.argv[1]?.endsWith('serve.mjs')) serve(+(process.argv[2] ?? 4173)).then((s) => console.log(s.url));
