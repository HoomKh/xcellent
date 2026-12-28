/* Files the pages point at. Every address carries a fingerprint of its file, so a browser may keep it for a year and still never shows an old one.
   The styles travel inside the page: one trip less before the first words are on screen. */
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from '../config.ts';

const DIR = join(ROOT, 'public/a'), print = (v: string | Buffer, n = 8) => createHash('sha256').update(v).digest('hex').slice(0, n);
const stamps = new Map<string, [number, string]>();
export const stamp = (f: string) => { const p = join(DIR, f), m = statSync(p).mtimeMs, had = stamps.get(f); if (had?.[0] === m) return had[1]; const h = print(readFileSync(p)); stamps.set(f, [m, h]); return h; };
export const asset = (f: string) => `/a/${f}?v=${stamp(f)}`;
/* changes with every release, so a page kept from before a release is never taken for the current one */
const walk = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]);
export const BUILD = print([...walk(join(ROOT, 'src')), ...walk(DIR)].sort().map(f => f.slice(ROOT.length) + print(readFileSync(f), 16)).join('\n'));

/* ---- pictures of the city. AVIF first, JPEG where that is unknown ---- */
const either = (n: string, w = '') => `image-set(url(${asset(`stills/${n}.avif`)}${w}) type('image/avif'),url(${asset(`stills/${n}.jpg`)}${w}) type('image/jpeg'))`;
const tallOf = (n: string) => n === 'hero' ? 'phone' : `${n}-tall`;
/* the wide one and the one for a phone, as two values the styles choose from */
export const shade = (n: string) => `--still:${either(n)};--tall:${either(tallOf(n))}`;
export const preload = (n: string) => [[n, 'not all and (max-aspect-ratio: 9/10)'], [tallOf(n), '(max-aspect-ratio: 9/10)']].map(([f, m]) => `<link rel="preload" as="image" type="image/avif" href="${asset(`stills/${f}.avif`)}" media="${m}" fetchpriority="high">`).join('\n');
/* a picture in the text. `first` is for the one a visitor sees before scrolling */
export const photo = (n: string, sizes: string, first = false, attrs = '') => { const set = (x: string) => `${asset(`stills/${n}-small.${x}`)} 720w, ${asset(`stills/${n}.${x}`)} 1600w`; return `<picture><source type="image/avif" srcset="${set('avif')}" sizes="${sizes}"><img${attrs} src="${asset(`stills/${n}.jpg`)}" srcset="${set('jpg')}" sizes="${sizes}" alt="" width="1600" height="900" ${first ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async"></picture>`; };

/* ---- the styles: read, tightened, pictures and fonts given their fingerprints ---- */
export const tight = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '').split(/("[^"]*"|'[^']*'|url\([^)]*\))/).map((s, i) => i % 2 ? s : s.replace(/\s+/g, ' ').replace(/ ?([{};,]) ?/g, '$1').replace(/: /g, ':').replace(/;}/g, '}')).join('').trim();
/* read once per start. The browser is told the fingerprint of exactly these styles, so a file that changes under a running site must not change one without the other */
let kept: { css: string; hash: string } | null = null;
const FILES = ['tokens.css', 'film.css', 'site.css'];
export const style = () => { if (kept) return kept;
  const css = tight(FILES.map(f => readFileSync(join(DIR, f), 'utf8')).join('\n')).replace(/url\(\/a\/stills\/([\w-]+)\.jpg\)/g, (_, n) => either(n)).replace(/url\(fonts\/([\w-]+\.woff2)\)/g, (_, f) => `url(${asset(`fonts/${f}`)})`);
  return kept = { css, hash: `'sha256-${createHash('sha256').update(css).digest('base64')}'` }; };
