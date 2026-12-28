/* A plain file host that behaves like GitHub Pages: files under a folder, a redirect to the slash, 404.html for everything else.
   To look at a copy: PAGES_URL=http://localhost:4412/xcellent npm run export, then node test/files.ts dist 4412 /xcellent */
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join, normalize } from 'node:path';
const MIME: Record<string, string> = { html: 'text/html; charset=utf-8', js: 'application/javascript; charset=utf-8', json: 'application/json; charset=utf-8', css: 'text/css; charset=utf-8', xml: 'application/xml', txt: 'text/plain; charset=utf-8', svg: 'image/svg+xml', jpg: 'image/jpeg', png: 'image/png', avif: 'image/avif', ico: 'image/vnd.microsoft.icon', woff2: 'font/woff2', webmanifest: 'application/manifest+json' };
export const files = (dir: string, base = '') => createServer((rq, rs) => { const path = decodeURIComponent(new URL(rq.url!, 'http://x').pathname); let f = join(dir, normalize('/' + path.slice(base.length))), status = 200;
  if (!path.startsWith(base + '/')) f = '';
  if (rq.method !== 'GET' && rq.method !== 'HEAD') { rs.writeHead(405); return rs.end(); }
  if (f && existsSync(f) && statSync(f).isDirectory()) { if (!path.endsWith('/')) { rs.writeHead(301, { location: path + '/' }); return rs.end(); } f = join(f, 'index.html'); }
  if (!f || !existsSync(f)) { status = 404; f = join(dir, '404.html'); } const type = MIME[f.split('.').pop()!] || 'application/octet-stream', raw = readFileSync(f), zip = /text|json|javascript|xml|svg/.test(type) && /gzip/.test(String(rq.headers['accept-encoding'])), out = zip ? gzipSync(raw) : raw;
  rs.writeHead(status, { 'content-type': type, 'cache-control': 'max-age=600', 'content-length': out.length, ...(zip ? { 'content-encoding': 'gzip' } : {}) }); rs.end(rq.method === 'HEAD' ? undefined : out); });
if (process.argv[1] && import.meta.filename === process.argv[1]) { const [, , dir, port, base] = process.argv; files(dir, base || '').listen(+port, '127.0.0.1', () => console.log(`http://localhost:${port}${base || ''}/`)); }
