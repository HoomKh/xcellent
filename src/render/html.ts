/* Small helpers for writing pages. Every visible sentence goes through `t`, so the page knows which approved segments it shows. */
import { createHash } from 'node:crypto';
import { SITE_URL } from '../config.ts';
import type { Snap } from '../gate.ts';
import { can, langs, search } from '../settings.ts';
import { asset, preload, shade, style } from './assets.ts';
import { describe, FULL, graph, titled, type Node } from './seo.ts';
export { asset };
import { LEGAL } from '../seed/content.ts';

export const esc = (v: any) => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
export class Page {
  s: Snap; path: string; used = new Set<string>(); preview: { doc: string; n: number; note: string } | null;
  constructor(s: Snap, path: string, preview: Page['preview'] = null) { this.s = s; this.path = path; this.preview = preview; }
  raw(id: string) { const x = this.s.seg.get(id); if (!x) throw new Error(`No approved text for ${id}`); this.used.add(id); return x.text; }
  has(id: string) { return this.s.seg.has(id); }
  t(id: string) { return esc(this.raw(id)); }
  el(tag: string, id: string, attrs = '') { return `<${tag}${attrs ? ' ' + attrs : ''} data-s="${id}">${this.t(id)}</${tag}>`; }
  sp(id: string) { return this.el('span', id); }
  /* text with a blank in it, such as "Reviewed by {n}": the filled value travels beside the approved words */
  fill(tag: string, id: string, v: Record<string, string>, attrs = '') { return `<${tag}${attrs ? ' ' + attrs : ''} data-s="${id}" data-v="${esc(JSON.stringify(v))}">${esc(this.raw(id).replace(/\{(\w+)\}/g, (_, k) => v[k] ?? ''))}</${tag}>`; }
}
export const BOOT = "document.documentElement.classList.remove('flat')", BOOT_HASH = `'sha256-${createHash('sha256').update(BOOT).digest('base64')}'`;
/* words the scripts need. The translator is told about them like any other segment on the page */
const JS = ['auto', 'autoOff', 'english', 'send', 'sending', 'done', 'done2', 'miss', 'stale', 'fail', 'retry', 'another', 'saved', 'close', 'menu', 'gTitle', 'gHello', 'gRule', 'gAsk', 'gSend', 'gVoice', 'gStop', 'gPhoto', 'gPhotoNote', 'gListen', 'gQuiet', 'gSource', 'gOpen', 'gForm', 'gPerson', 'gManual', 'gThinking', 'gOff', 'gLang', 'gHeard', 'gNew', 'services', 'contact'], FILM = ['floor', 'found', 'ready', 'night', 'first', 'sunrise', 'morning', 'midday', 'afternoon', 'sunset', 'asked', 'askElse'];
export type Opt = { title: string; about: string; main: string; home?: boolean; form?: boolean; index?: boolean; cls?: string; seo?: { type?: string | string[]; nodes?: Node[]; main?: string; article?: { published: string; modified: string; section: string } }; still?: string; end?: string; city?: boolean; status?: string };

export const layout = (c: Page, o: Opt) => {
  const enq = o.form ? '#enquire' : '/en/contact/', here = (p: string) => c.path === p || p !== '/en/' && c.path.startsWith(p) ? ' aria-current="page"' : '', on = langs().filter(l => l.on), g = can();
  const link = (p: string, id: string) => c.s.routes.has(p) ? `<a href="${p}"${here(p)} data-s="${id}">${c.t(id)}</a>` : '', links = [link('/en/services/', 'ui.services'), link('/en/approach/', 'ui.approach'), link('/en/insights/', 'ui.insights'), link('/en/about/', 'ui.about')].join('');
  const tongue = (id: string) => `<div class="langs" id="${id}" role="group" aria-label="Translate"><button type="button" lang="en" data-lang="en" aria-pressed="true">English</button>${on.map(l => `<button type="button" lang="${l.code}" data-lang="${l.code}" dir="${l.dir}" aria-pressed="false">${l.name}</button>`).join('')}</div>`;
  const words: Record<string, string> = {}; for (const k of [...JS, ...(o.home ? FILM : [])]) words[`ui.${k}`] = c.raw(`ui.${k}`);
  const starts = [{ seg: 'page.home.try1', choice: 'S2', say: 1 }, { seg: 'page.home.try3', choice: 'S5', say: 1 }, { seg: 'ans.where.q', choice: 'ans.where' }, { seg: 'ans.fees.q', choice: 'ans.fees' }].filter(x => c.has(x.seg) && (x.choice.startsWith('ans.') || c.s.services.some(v => v.id === x.choice))); for (const x of starts) words[x.seg] = c.raw(x.seg);
  const data = { path: c.path, version: c.s.version, words, langs: on.map(l => ({ code: l.code, dir: l.dir, name: l.name })), guide: { on: g.guide, voice: g.voice, picture: g.picture, speech: g.speech, many: g.many }, starts, topics: c.s.services.map(s => ({ id: s.id, k: s.k, on: s.on })), preview: c.preview && { doc: c.preview.doc, n: c.preview.n }, a: { plan: asset('plan.js'), city: asset('city.js'), room: asset('room.js'), light: asset('light.js'), guide: asset('guide.js'), guideCss: asset('guide.css') } };
  const url = SITE_URL + c.path, noindex = o.index === false || !!c.preview, title = o.home ? `${FULL}: capital, well placed` : titled(o.title), still = o.still || 'hero', seen = o.home || o.city, first = seen && o.cls !== 'plain', about = describe(o.about), share = `/a/share/${still === 'hero' ? 'home' : still}.jpg`, r = c.s.routes.get(c.path), found = search();
  const meta = (k: string, v: string) => `<meta property="${k}" content="${esc(v)}">`;
  return `<!doctype html>
<html lang="en" dir="ltr" class="flat ${o.home ? 'home' : 'inner'} ${o.cls || ''}"${o.home || o.city ? '' : ' data-ground="paper"'}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(about)}">
${noindex ? '<meta name="robots" content="noindex">' : `<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1">
<link rel="canonical" href="${url}">
${[meta('og:site_name', 'Xcellent'), meta('og:locale', 'en_GB'), meta('og:type', o.seo?.article ? 'article' : 'website'), meta('og:title', title), meta('og:description', about), meta('og:url', url), meta('og:image', SITE_URL + share), meta('og:image:width', '1200'), meta('og:image:height', '630'), meta('og:image:alt', `${FULL}: the tower above the city`), ...(o.seo?.article ? [meta('article:published_time', o.seo.article.published), meta('article:modified_time', o.seo.article.modified), meta('article:section', o.seo.article.section)] : [])].join('\n')}
<meta name="twitter:card" content="summary_large_image">
<link rel="alternate" type="application/atom+xml" title="Insights" href="/en/insights/feed.xml">${o.home ? `${found.google ? `\n<meta name="google-site-verification" content="${esc(found.google)}">` : ''}${found.bing ? `\n<meta name="msvalidate.01" content="${esc(found.bing)}">` : ''}` : ''}`}
<meta name="theme-color" content="${seen ? '#080b17' : '#fbf6ec'}">
<link rel="icon" href="/favicon.ico" sizes="32x32">
<link rel="icon" href="${asset('icons/icon.svg')}" type="image/svg+xml">
<link rel="apple-touch-icon" href="${asset('icons/apple-touch-icon.png')}">
<link rel="manifest" href="/site.webmanifest">
${first ? preload(still) : ''}
<style>${style().css}</style>
${seen ? `<script defer src="${asset('moods.js')}"></script>` : ''}
<script defer src="${asset('site.js')}"></script>
<script defer src="${asset(o.home ? 'film.js' : 'scene.js')}"></script>
${noindex ? '' : `<script type="application/ld+json">${JSON.stringify(graph(c.s, { path: c.path, name: o.home ? FULL : o.title, about, image: share, modified: r?.modified, ...o.seo })).replace(/</g, '\\u003c')}</script>`}
<script>${BOOT}</script>
</head>
<body>
<a class="skip" href="${o.home ? '#s1' : '#main'}" data-s="ui.skip">${c.t('ui.skip')}</a>
${c.preview ? `<p class="draft" lang="en" dir="ltr">${esc(c.preview.note)}</p>` : ''}
${seen ? `<div class="world" aria-hidden="true"${still === 'hero' ? '' : ` style="${shade(still)}"`}><canvas id="city"></canvas></div>` : ''}
${o.home ? '<div class="level" aria-hidden="true"><b></b><span></span></div>\n<p class="mark" aria-hidden="true"><b></b><span></span></p>' : ''}
<header class="head">
  <a class="brand" href="${o.home ? '#top' : '/en/'}">Xcellent</a>
  ${o.home ? '<p class="hour" aria-hidden="true"><b></b> <span></span></p>' : ''}
  <nav class="links" aria-label="Main">${links}</nav>
  <div class="tongue"><button type="button" class="open" aria-expanded="false" aria-controls="langs"><span lang="en">Translate</span></button>${tongue('langs').replace('<div ', '<div hidden ')}</div>
  <button type="button" class="open more" aria-expanded="false" aria-controls="menu"><span data-s="ui.menu">${c.t('ui.menu')}</span></button>
  <a class="btn" href="${enq}" data-s="ui.enquire">${c.t('ui.enquire')}</a>
</header>
<div class="menu" id="menu" role="dialog" aria-label="Menu" hidden><nav aria-label="Main">${links}${link('/en/contact/', 'ui.contact')}</nav><p lang="en" dir="ltr" class="trans">Translate</p>${tongue('langs2')}</div>
<p class="auto-bar" role="status" hidden><span></span> <button type="button" class="link" data-lang="en" data-s="ui.english">${c.t('ui.english')}</button></p>
${o.main}
<footer id="end" class="${o.home ? 'over' : ''}" ${o.home ? '' : 'data-zone="night"'}>${o.end || ''}
  <p class="brand">Xcellent</p>
  <nav class="ends" aria-label="Footer">${links}${link('/en/contact/', 'ui.contact')}${link('/en/privacy/', 'ui.privacy')}${link('/en/terms/', 'ui.terms')}<button type="button" class="link" data-open="choices" data-s="ui.privacyChoices">${c.t('ui.privacyChoices')}</button></nav>
  <p lang="en" dir="ltr">${esc(LEGAL.company)}</p><p lang="en" dir="ltr">${esc(LEGAL.footer)}</p>
</footer>
<dialog id="choices" class="choices" aria-labelledby="chh"><form method="dialog" lang="en" dir="ltr"><h2 id="chh">Privacy choices</h2><p>Both are off until you turn them on. Neither is needed to use the site or to send an enquiry. Notice ${LEGAL.notice}.</p><label class="tick"><input type="checkbox" name="analytics"><span>${esc(LEGAL.analytics)}</span></label><label class="tick"><input type="checkbox" name="marketing"><span>${esc(LEGAL.marketing)}</span></label><p class="hint" hidden></p><p class="row"><button class="btn" value="save">Save choices</button><button class="link" value="close" formnovalidate>Close</button></p></form></dialog>
<script type="application/json" id="x">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>
</body>
</html>`;
};
/* ids the browser may ask to have translated for this page */
export const idsOf = (c: Page) => [...c.used];
