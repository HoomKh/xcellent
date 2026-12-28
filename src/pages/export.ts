/* Writes the public site as plain files, for a host that has no server, such as GitHub Pages: npm run export
   pages.json says where the copy will live. The panel, stored enquiries and the models need the server and are not part of it. */
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';

const HERE = join(import.meta.dirname, '../..'), set = JSON.parse(readFileSync(join(HERE, 'pages.json'), 'utf8')) as { url: string; index: boolean };
const URL_ = (process.env.PAGES_URL || set.url).replace(/\/$/, ''), OUT = process.env.PAGES_OUT || join(HERE, 'dist'), { pathname, hostname } = new URL(URL_), BASE = pathname.replace(/\/$/, '');
/* its own empty data folder, no .env and no key: nothing private can find its way into the files */
const data = mkdtempSync(join(tmpdir(), 'xc-pages-')); for (const k of ['OPENROUTER_API_KEY', 'PREVIEW_PASSWORD', 'ADMIN_EMAIL', 'ADMIN_PASSWORD', 'STAFF_PASSWORD']) delete process.env[k]; Object.assign(process.env, { XC_TEST: '1', XC_DATA: data, DEMO: 'off', SITE_URL: URL_ });

const [{ start }, { site }, { draw, robots, sitemap }, { feed, manifest, SPECULATE }, { index }, { LINES }, { translate }, { langs }, { style }, { policy }, { db, crmDb }] = await Promise.all([import('../seed/load.ts'), import('../gate.ts'), import('../render/public.ts'), import('../render/seo.ts'), import('../guide/index.ts'), import('../seed/content.ts'), import('../translate.ts'), import('../settings.ts'), import('../render/assets.ts'), import('../render/policy.ts'), import('../db.ts')]);
start(); const s = site(), hash = (v: string | Buffer) => createHash('sha256').update(v), sha = (v: string) => `'sha256-${hash(v).digest('base64')}'`, print = (v: string | Buffer) => hash(v).digest('hex').slice(0, 8);

/* what is different on a copy: it says so where somebody would type, and again after the button */
const SAY: Record<string, Record<string, string>> = {
  'ui.sendNote': { en: 'This is a demonstration. Nothing you type here is sent or stored.', fa: 'این یک نسخه‌ی نمایشی است. چیزی که اینجا می‌نویسید ارسال یا ذخیره نمی‌شود.', ar: 'هذه نسخة تجريبية. لا يُرسل أو يُحفظ أي شيء تكتبه هنا.' },
  'ui.demo': { en: 'The form works. This is a demonstration, so nothing was sent or stored. On the live site a person would now have your enquiry.', fa: 'فرم کار می‌کند. چون این نسخه نمایشی است، چیزی ارسال یا ذخیره نشد. در سایت اصلی، درخواست شما الان به دست یک نفر رسیده بود.', ar: 'النموذج يعمل. هذه نسخة تجريبية، لذلك لم يُرسل أو يُحفظ شيء. في الموقع الفعلي يكون استفساركم الآن لدى أحد الموظفين.' },
};
s.seg.get('ui.sendNote')!.text = SAY['ui.sendNote'].en;

/* ---- writing. Addresses that begin at the root move under the folder the copy lives in ---- */
const move = (v: string) => BASE ? v.replace(/(?<=["'(=,\s])\/(?=(?:en|a)\/|favicon\.ico|site\.webmanifest)/g, BASE + '/') : v;
if (existsSync(OUT) && readdirSync(OUT).length && !existsSync(join(OUT, '.nojekyll'))) { console.error(`${OUT} holds something this program did not write, so it was left alone.`); process.exit(1); }
rmSync(OUT, { recursive: true, force: true }); const put = (f: string, v: string | Buffer) => { const p = join(OUT, f); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, v); };
const stamped = (f: string, v: string) => { put(f, v); return `${BASE}/${f}?v=${print(v)}`; };
const PANEL = /^(staff\.(css|js)|tokens\.css|film\.css|site\.css)$/; cpSync(join(HERE, 'public/a'), join(OUT, 'a'), { recursive: true, filter: f => !PANEL.test(basename(f)) && basename(f) !== '.DS_Store' });
put('favicon.ico', readFileSync(join(HERE, 'public/a/icons/favicon.ico')));

/* ---- the part that runs in the browser: the server's own modules, each in its own scope, in one file ---- */
const pack = (entry: string) => { const seen = new Map<string, string>(), out: string[] = []; const add = (file: string): string => { const had = seen.get(file); if (had) return had; const name = `m${seen.size}`; seen.set(file, name); const names: string[] = [];
  const js = stripTypeScriptTypes(readFileSync(file, 'utf8')).replace(/^import\s*\{([^}]*)\}\s*from\s*'(\.[^']+)';?/gm, (_, what: string, from: string) => `const {${what.replace(/ as /g, ': ')}} = ${add(join(dirname(file), from))};`).replace(/^export const (\w+)/gm, (_, n: string) => { names.push(n); return `const ${n}`; });
  if (/^\s*(import|export)\b/m.test(js)) throw new Error(`${basename(file)} uses an import or export the copy cannot carry`); out.push(`const ${name} = (() => {\n${js.replace(/[ \t]+$/gm, '').replace(/\n{2,}/g, '\n')}\nreturn { ${names.join(', ')} };\n})();`); return name; };
  add(entry); return `(() => {\n${out.join('\n')}\n})();\n`; };
const local = stamped('a/local.js', pack(join(HERE, 'src/pages/local.ts')));
const ix = index(), used = new Set(ix.entries.flatMap(e => e.segs)); for (const a of ['start', 'fees', 'after']) used.add(`ans.${a}.q`);
const book = stamped('a/guide.json', move(JSON.stringify({ lines: LINES, services: s.services.map(v => ({ id: v.id, name: v.name })), topics: s.topics, entries: ix.entries.map(({ text, ...e }) => e), text: Object.fromEntries([...used].filter(i => s.seg.has(i)).map(i => [i, s.seg.get(i)!.text])) })));
const words: Record<string, string> = {}; for (const l of langs().filter(l => l.on)) { const t = await translate(l.code, [...s.seg.keys()]); if (t.status !== 'ok' && Object.keys(t.text).length < s.seg.size * .9) throw new Error(`${l.english} is not ready: ${Object.keys(t.text).length} of ${s.seg.size} lines`); for (const [k, v] of Object.entries(SAY)) { if (!v[l.code]) throw new Error(`${k} has no ${l.english}`); t.text[k] = v[l.code]; } words[l.code] = stamped(`a/words/${l.code}.json`, JSON.stringify(t.text)); }

/* ---- the pages ---- */
const only = (v: string, a: string | RegExp, b: string) => { const n = v.split(a).length - 1; if (typeof a === 'string' ? n !== 1 : !a.test(v)) throw new Error(`The page changed: cannot find ${a}`); return v.replace(a, () => b); };
const rules = move(SPECULATE), css = style().css, moved = move(css), csp = policy({ style: sha(moved), scripts: [sha(rules)], secure: URL_.startsWith('https:'), header: false });
const dress = (html: string) => { html = only(html, `<style>${css}</style>`, '<style></style>'); const had = html.match(/<script type="application\/json" id="x">(.*?)<\/script>/s)!; const x = JSON.parse(had[1]);
  Object.assign(x, { base: BASE, local: { guide: book, words } }); x.words['ui.demo'] = SAY['ui.demo'].en; x.a.local = local; for (const k of Object.keys(x.a)) if (!x.a[k].startsWith(BASE + '/a/')) x.a[k] = BASE + x.a[k];
  html = move(html.replace(had[0], () => '<!--x-->')).replace('<!--x-->', () => `<script type="application/json" id="x">${JSON.stringify(x).replace(/</g, '\\u003c')}</script>`);
  html = only(html, '<style></style>', `<style>${moved}</style>`); html = only(html, '<meta charset="utf-8">', `<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="${csp}">`);
  if (!set.index) html = html.replace(/<meta name="robots" content="index[^"]*">/, '<meta name="robots" content="noindex">');
  if (html.includes('id="enq"')) html = only(html, `method="post" action="${BASE}/en/contact/"`, 'method="dialog"'); // without scripts the button does nothing, rather than post to nowhere
  return only(html, '</body>', `<script type="speculationrules">${rules}</script>\n</body>`); };
const pages = [...s.routes.keys()]; for (const p of pages) put(join(p, 'index.html'), dress(draw(p, s).html)); put('index.html', readFileSync(join(OUT, 'en/index.html'))); put('404.html', dress(draw('/en/not-here/', s).html));
put('en/insights/feed.xml', feed(s)); put('site.webmanifest', JSON.stringify({ ...JSON.parse(move(manifest())), scope: `${BASE}/` })); put('.nojekyll', '');
/* while the copy is not for search engines they may still read it: that is how they see the "noindex" in each page */
put('robots.txt', set.index ? robots() : 'User-agent: *\nDisallow:\n'); if (set.index) put('sitemap.xml', sitemap()); if (!hostname.endsWith('.github.io') && hostname !== 'localhost' && hostname !== '127.0.0.1') put('CNAME', hostname + '\n');

/* ---- every address in every file must lead somewhere ---- */
const files: string[] = [], walk = (d: string) => { for (const e of readdirSync(d, { withFileTypes: true })) e.isDirectory() ? walk(join(d, e.name)) : files.push(join(d, e.name)); }; walk(OUT);
const lost = new Set<string>(), ids = new Map<string, string>(); const known = (u: string) => { const [, path, , frag] = u.match(/^([^?#]*)(\?[^#]*)?(?:#(.*))?$/)!; if (!path.startsWith(BASE + '/')) return false; let f = join(OUT, path.slice(BASE.length)); if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html'); if (!existsSync(f)) return false; if (!frag || !f.endsWith('.html')) return true; if (!ids.has(f)) ids.set(f, readFileSync(f, 'utf8')); return ids.get(f)!.includes(`id="${frag}"`); };
for (const f of files.filter(f => /\.(html|json|webmanifest)$/.test(f))) { const v = readFileSync(f, 'utf8'); const all = [...v.matchAll(/(?:href|src|url|start_url)["']?[=:]\s*["'](\/[^"']*)["']/g), ...v.matchAll(/url\((\/[^)]*)\)/g)].map(m => m[1]); for (const m of v.matchAll(/srcset="([^"]*)"/g)) all.push(...m[1].split(',').map(x => x.trim().split(' ')[0])); for (const u of new Set(all)) if (!known(u)) lost.add(`${f.slice(OUT.length)} -> ${u}`); }
for (const d of [db, crmDb]) d.close(); rmSync(data, { recursive: true, force: true });
if (lost.size) { console.error(`These addresses lead nowhere:\n${[...lost].slice(0, 20).join('\n')}`); process.exit(1); }
console.log(`${pages.length + 2} pages, ${files.length} files, ${(files.reduce((n, f) => n + statSync(f).size, 0) / 1e6).toFixed(1)} MB in ${OUT}\nfor ${URL_}/${set.index ? '' : ' (search engines are asked to leave it out)'}`);
