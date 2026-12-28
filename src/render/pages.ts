import { layout, esc, type Page } from './html.ts';
import { form } from './form.ts';
import { photo, shade } from './assets.ts';
import { abs, crumbs, describe, listed, ORG_REF, serviceNode } from './seo.ts';
import { LEGAL } from '../seed/content.ts';
import { nameOf, type LiveService } from '../gate.ts';

const day = (d: string) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const pic = (k: number) => `s${k + 1}`;
/* a place where the city shows through. `k` is the stage of the tower the camera goes to */
const room = (k: number | string, inner: string, cls = 'hero', id = 'main', extra = '') => `<section class="${cls}" id="${id}" data-k="${k}"${+k >= 0 && +k <= 6 && +k % 1 === 0 ? ` style="${shade(pic(+k))}"` : ''}${extra}><div class="stage"><div class="copy">${inner}</div></div></section>`;
const ladder = (c: Page, title: string, steps: [string, string][]) => `<section class="sheet night ladder" id="steps" data-zone="night"><div class="wrap">
  <div class="rise" aria-hidden="true">${steps.map(() => '<i></i>').join('')}</div>
  <div>${c.el('h2', title)}<ol>${steps.map(([a, b]) => `<li>${c.el('h3', a)}${c.el('p', b)}</li>`).join('')}</ol></div></div></section>`;

export const home = (c: Page) => { const s = c.s, P = 'page.home', live = new Map(s.services.map(v => [v.k, v]));
  const scene = (k: number) => { const v = live.get(k), n = k + 1; if (!v) return `<section class="scene off" id="s${n}" aria-hidden="true"><div class="stage"><div class="copy"></div></div></section>`; const i = v.id;
    return `<section class="scene" id="s${n}" aria-labelledby="t${n}"><div class="stage"><div class="copy">
  ${c.el('h2', `${i}.headline`, `id="t${n}" tabindex="-1"`)}
  <p class="body"><b data-s="${i}.name">${c.t(`${i}.name`)}</b>. ${c.sp(`${i}.lead`)}</p>
  <p class="gain">${c.sp(`${P}.gainLabel`)} <b data-s="${i}.gain">${c.t(`${i}.gain`)}</b></p>
  ${v.on.length > 1 ? `<fieldset class="pick">${c.el('legend', `${P}.part`)}${['A', 'B'].map(p => `<label><input type="radio" name="p${n}" value="${p}">${c.sp(`${i}.parts.${p}.0`)}</label>`).join('')}</fieldset>` : ''}
  <div class="act"><a class="btn" href="#enquire" data-topic="${i}" data-s="${P}.ask">${c.t(`${P}.ask`)}</a><a class="link" href="/en/services/${v.slug}/" data-s="${P}.more">${c.t(`${P}.more`)}</a><p>${c.sp(`${P}.not`)} ${c.sp(`${i}.not`)}</p></div>
</div></div></section>`; };
  const tries = [['try1', 'S2'], ['try2', 'S6'], ['try3', 'S5']].filter(([, a]) => s.services.some(v => v.id === a));
  return layout(c, { home: true, form: true, title: 'Home', about: listed(c.raw(`${P}.lead`), s.services.map(v => v.name)), seo: { nodes: s.services.map(serviceNode), main: abs('/#org') }, main: `<nav class="seven" aria-label="Services"><ol style="--n:${s.services.length}">${[0, 1, 2, 3, 4, 5, 6].map(k => { const v = live.get(k); return v ? `<li><a href="#s${k + 1}" data-k="${k}"><i>${s.services.indexOf(v) + 1}</i> ${c.sp(`${v.id}.short`)}</a></li>` : ''; }).join('')}</ol></nav>
<main id="main">
<section class="hero" id="top" aria-labelledby="h1"><div class="stage"><div class="copy">
    ${c.el('h1', `${P}.h1`, 'id="h1" tabindex="-1"')}
    ${c.el('p', `${P}.lead`, 'class="lead"')}
    <form class="ask" id="ask" autocomplete="off">
      <label for="q" data-s="${P}.askLabel">${c.t(`${P}.askLabel`)}</label>
      <div class="field"><input id="q" name="q" maxlength="300" placeholder="We have a hotel offer"><button type="submit" data-s="${P}.go">${c.t(`${P}.go`)}</button></div>
    </form>
    <div class="say" id="say" role="status"></div>
    <ul class="tries" aria-label="Examples">${tries.map(([t, a]) => `<li><button type="button" data-i="${a}" data-s="${P}.${t}">${c.t(`${P}.${t}`)}</button></li>`).join('')}</ul>
</div></div></section>
${[0, 1, 2, 3, 4, 5, 6].map(scene).join('\n')}
<div class="exit"></div>
${form(c)}
</main>` }); };

export const services = (c: Page) => { const P = 'page.services'; return layout(c, { title: c.raw(`${P}.title`), about: listed(c.raw(`${P}.lead`), c.s.services.map(v => v.name)), city: true, cls: 'index', seo: { type: 'CollectionPage', main: abs('/en/services/#list'), nodes: [crumbs('/en/services/', ['Services', '/en/services/']), { '@type': 'ItemList', '@id': abs('/en/services/#list'), numberOfItems: c.s.services.length, itemListElement: c.s.services.map((v, i) => ({ '@type': 'ListItem', position: i + 1, name: v.name, url: abs(`/en/services/${v.slug}/`) })) }] },
  main: `<main>${room(-1, `${c.el('h1', `${P}.headline`, 'tabindex="-1"')}${c.el('p', `${P}.lead`, 'class="lead"')}<ol class="floors">${c.s.services.map(v => `<li><a href="/en/services/${v.slug}/" data-at="${v.k}"><b data-s="${v.id}.name">${c.t(`${v.id}.name`)}</b>${c.sp(`${v.id}.headline`)}</a></li>`).join('')}</ol>`)}</main>` }); };

export const service = (c: Page, v: LiveService) => { const i = v.id, P = 'page.home', at = c.s.services.findIndex(x => x.id === i), next = c.s.services[(at + 1) % c.s.services.length], art = c.s.articles.find(a => a.listed && a.act.startsWith(i)), rows = v.sample?.rows || [], url = `/en/services/${v.slug}/`;
  return layout(c, { title: v.name, about: describe(v.lead, v.headline, `${c.raw('page.home.gainLabel')} ${v.gain}`), city: true, form: true, still: pic(v.k), seo: { main: abs(url) + '#service', nodes: [crumbs(url, ['Services', '/en/services/'], [v.name, url]), serviceNode(v)] },
    main: `<main>
${room(v.k, `${c.el('h1', `${i}.headline`, 'tabindex="-1"')}
  <p class="body"><b data-s="${i}.name">${c.t(`${i}.name`)}</b>. ${c.sp(`${i}.lead`)}</p>
  <p class="gain">${c.sp(`${P}.gainLabel`)} <b data-s="${i}.gain">${c.t(`${i}.gain`)}</b></p>
  <div class="act"><a class="btn" href="#enquire" data-topic="${i}" data-s="${P}.ask">${c.t(`${P}.ask`)}</a><p>${c.sp(`${P}.not`)} ${c.sp(`${i}.not`)}</p></div>`)}
<section class="sheet two" data-zone="paper"><div class="wrap">
  <div id="who">${c.el('h2', 'ui.client')}${c.el('p', `${i}.client`, 'class="big"')}${v.note ? c.el('p', `${i}.note`, 'class="aside"') : ''}</div>
  <div id="inputs">${c.el('h2', 'ui.inputs')}<ol class="need">${v.inputs.map((_, n) => c.el('li', `${i}.inputs.${n}`)).join('')}</ol></div></div></section>
${v.steps.length ? ladder(c, 'ui.steps', v.steps.map((_, n) => [`${i}.steps.${n}.0`, `${i}.steps.${n}.1`])) : ''}
<section class="sheet" data-zone="paper"><div class="wrap">
  ${v.sample ? `<div class="paperwork" id="sample"><div class="cap">${c.el('h2', 'ui.sample')}${c.el('p', `${i}.sample.note`)}</div>
  <div class="doc"><div class="top"><b data-s="${i}.sample.title">${c.t(`${i}.sample.title`)}</b>${c.sp('ui.sampleTag')}</div><table><thead><tr>${v.sample.cols.map((_, n) => c.el('th', `${i}.sample.cols.${n}`, 'scope="col"')).join('')}</tr></thead><tbody>${rows.map((r, y) => `<tr>${r.map((_, x) => x ? `<td><i data-s="${i}.sample.cols.${x}">${c.t(`${i}.sample.cols.${x}`)}</i> ${c.sp(`${i}.sample.rows.${y}.${x}`)}</td>` : c.el('th', `${i}.sample.rows.${y}.0`, 'scope="row"')).join('')}</tr>`).join('')}</tbody></table></div></div>` : ''}
  ${v.on.length > 1 ? `<div class="halves" id="parts">${c.el('h2', 'ui.partsTitle')}<div>${(['A', 'B'] as const).map(p => `<div>${c.el('h3', `${i}.parts.${p}.0`)}${c.el('p', `${i}.parts.${p}.1`)}<a class="link" href="#enquire" data-topic="${i}" data-part="${p}" data-s="ui.askThis">${c.t('ui.askThis')}</a></div>`).join('')}</div></div>` : ''}
  <div class="not" id="limits">${c.el('h2', 'ui.limits')}<ul>${v.limits.map((_, n) => c.el('li', `${i}.limits.${n}`)).join('')}</ul></div>
  ${art ? `<a class="read" href="/en/insights/${art.slug}/">${photo(pic(v.k), '(max-aspect-ratio: 9/10) 92vw, (max-width: 760px) 92vw, 38vw')}<span>${c.sp('ui.reading')}<b data-s="art.${art.slug}.title">${c.t(`art.${art.slug}.title`)}</b>${c.sp(`art.${art.slug}.summary`)}</span></a>` : ''}
</div></section>
${form(c, { topic: i })}
${next && next.id !== i ? `<section class="hero window" data-k="${next.k}" style="${shade(pic(next.k))}"><a class="stage" href="/en/services/${next.slug}/"><span class="copy">${c.el('span', 'ui.next', 'class="lead"')}<b class="h" data-s="${next.id}.headline">${c.t(`${next.id}.headline`)}</b>${c.el('span', `${next.id}.name`, 'class="link"')}</span></a></section>` : ''}
</main>` }); };

export const approach = (c: Page) => { const P = 'page.approach', p = c.s.pages.approach; return layout(c, { title: p.title, about: describe(p.lead, p.headline), city: true, form: true, still: 's7', seo: { nodes: [crumbs('/en/approach/', ['Approach', '/en/approach/']), { '@type': 'FAQPage', '@id': abs('/en/approach/#faq'), inLanguage: 'en', mainEntity: c.s.answers.map(a => ({ '@type': 'Question', name: a.q, url: abs(`/en/approach/#q-${a.id}`), acceptedAnswer: { '@type': 'Answer', text: a.a } })) }] }, main: `<main>
${room(6, `${c.el('h1', `${P}.headline`, 'tabindex="-1"')}${c.el('p', `${P}.lead`, 'class="lead"')}<div class="act"><a class="btn" href="#enquire" data-s="ui.enquire">${c.t('ui.enquire')}</a></div>`)}
${ladder(c, `${P}.stepsTitle`, p.steps.map((_: any, n: number) => [`${P}.steps.${n}.0`, `${P}.steps.${n}.1`]))}
<section class="sheet" data-zone="paper"><div class="wrap"><div class="not">${c.el('h2', `${P}.ruleTitle`)}<ul>${p.rules.map((_: any, n: number) => c.el('li', `${P}.rules.${n}`)).join('')}</ul></div>
  <div class="faq">${c.el('h2', `${P}.faqTitle`)}<div>${c.s.answers.map(a => `<details id="q-${a.id}"><summary>${c.sp(`ans.${a.id}.q`)}</summary>${c.el('p', `ans.${a.id}.a`)}</details>`).join('')}</div></div></div></section>
${form(c)}
</main>` }); };

export const about = (c: Page) => { const P = 'page.about', p = c.s.pages.about; return layout(c, { title: p.title, about: p.lead, city: true, still: 's6', seo: { type: 'AboutPage', main: abs('/#org'), nodes: [crumbs('/en/about/', ['About', '/en/about/'])] }, main: `<main>
${room(5, `${c.el('h1', `${P}.headline`, 'tabindex="-1"')}${c.el('p', `${P}.lead`, 'class="lead"')}`)}
<section class="sheet" data-zone="paper"><div class="wrap"><div class="tale">${p.body.map((_: any, n: number) => `<div>${c.el('h2', `${P}.body.${n}.0`)}${c.el('p', `${P}.body.${n}.1`, 'class="big"')}</div>`).join('')}</div>
  <div class="owed">${c.el('h2', `${P}.missing`)}<ul>${p.missingItems.map((_: any, n: number) => c.el('li', `${P}.missingItems.${n}`)).join('')}</ul></div></div></section>
${room(3, `<b class="h" data-s="page.contact.headline">${c.t('page.contact.headline')}</b><div class="act"><a class="btn" href="/en/contact/" data-s="ui.enquire">${c.t('ui.enquire')}</a></div>`, 'hero window', 'start')}
</main>` }); };

const words = (a: any) => a.sections.flat(2).join(' ').split(/\s+/).length, mins = (a: any) => String(Math.max(2, Math.round(words(a) / 130)));
export const insights = (c: Page) => { const P = 'page.insights', p = c.s.pages.insights; return layout(c, { title: p.title, about: describe(p.lead, p.headline), cls: 'plain', seo: { type: ['CollectionPage', 'Blog'], nodes: [crumbs('/en/insights/', ['Insights', '/en/insights/'])] }, main: `<main id="main"><section class="sheet top" data-zone="paper"><div class="wrap">
  <div class="title">${c.el('h1', `${P}.headline`, 'tabindex="-1"')}${c.el('p', `${P}.lead`, 'class="lead"')}</div>
  <ol class="reads">${c.s.articles.filter(a => a.listed).map((a, n) => { const v = c.s.services.find(x => a.act.startsWith(x.id))!; return `<li><a href="/en/insights/${a.slug}/">${photo(pic(v.k), '(max-aspect-ratio: 9/10) 92vw, (max-width: 760px) 92vw, 38vw', n === 0)}<span><b data-s="art.${a.slug}.title">${c.t(`art.${a.slug}.title`)}</b>${c.sp(`art.${a.slug}.summary`)}<small>${c.sp(`${v.id}.short`)}, <time datetime="${a.reviewed}">${day(a.reviewed)}</time></small></span></a></li>`; }).join('')}</ol></div></section></main>` }); };
export const article = (c: Page, a: any) => { const A = `art.${a.slug}`, v = c.s.services.find(x => a.act.startsWith(x.id))!, url = `/en/insights/${a.slug}/`; return layout(c, { title: a.title, about: a.summary, cls: 'plain', still: pic(v.k), index: a.listed, seo: { main: abs(url) + '#article', article: { published: new Date(a.reviewed).toISOString(), modified: a.modified, section: v.name }, nodes: [crumbs(url, ['Insights', '/en/insights/'], [a.title, url]), { '@type': 'Article', '@id': abs(url) + '#article', headline: a.title, description: a.summary, datePublished: new Date(a.reviewed).toISOString(), dateModified: a.modified, inLanguage: 'en', wordCount: words(a), articleSection: v.name, author: { '@type': 'Organization', name: a.author }, publisher: ORG_REF, image: { '@type': 'ImageObject', url: abs(`/a/share/${pic(v.k)}.jpg`), width: 1200, height: 630 }, mainEntityOfPage: { '@id': abs(url) + '#page' }, isPartOf: { '@id': abs('/#site') }, about: { '@type': 'Service', '@id': abs(`/en/services/${v.slug}/`) + '#service', name: v.name, url: abs(`/en/services/${v.slug}/`) }, ...(a.evidence?.length ? { citation: a.evidence.filter((e: string[]) => /^https:/.test(e[1])).map((e: string[]) => e[1]) } : {}) }] },
  main: `<main id="main"><article class="sheet top essay" data-zone="paper"><div class="wrap">
  <header class="title">${c.el('h1', `${A}.title`, 'tabindex="-1"')}${c.el('p', `${A}.summary`, 'class="lead"')}<p class="meta">${c.sp('ui.by')} ${esc(a.author)}. ${c.sp('ui.reviewedBy')} ${esc(a.reviewer)} ${c.sp('ui.on')} <time datetime="${a.reviewed}">${day(a.reviewed)}</time>. ${c.fill('span', 'ui.readMin', { n: mins(a) })}. <span class="faint">(${c.sp('ui.sampleNames')})</span></p></header>
  ${photo(pic(v.k), '(max-aspect-ratio: 9/10) 92vw, (max-width: 760px) 92vw, 90vw', true, ' class="wide-pic"')}
  <div class="prose">${a.sections.map((x: any, n: number) => `<section id="p${n}">${c.el('h2', `${A}.sections.${n}.0`)}${x[1].map((_: any, m: number) => c.el('p', `${A}.sections.${n}.1.${m}`)).join('')}</section>`).join('')}
  ${a.evidence?.length ? `<section class="src">${c.el('h2', 'ui.sources')}<ul lang="en" dir="ltr">${a.evidence.map(([t, u]: string[]) => `<li><a href="${esc(/^https:\/\//.test(u) ? u : '#')}" rel="noopener external">${esc(t)}</a></li>`).join('')}</ul></section>` : ''}</div></div></article>
${room(v.k, `${c.el('span', 'ui.related', 'class="lead"')}<b class="h" data-s="${v.id}.headline">${c.t(`${v.id}.headline`)}</b><p class="body"><b data-s="${v.id}.name">${c.t(`${v.id}.name`)}</b>. ${c.sp(`${v.id}.lead`)}</p><div class="act"><a class="btn" href="/en/services/${v.slug}/" data-s="ui.openService">${c.t('ui.openService')}</a></div>`, 'hero window', 'service')}</main>`, city: true }); };

export const campaign = (c: Page, a: any) => { const A = `cam.${a.slug}`, v = c.s.services.find(x => a.act.startsWith(x.id))!; return layout(c, { title: a.title, about: a.lead, city: true, form: true, index: false, still: pic(v.k), cls: 'landing', main: `<main>
${room(v.k, `${c.el('h1', `${A}.headline`, 'tabindex="-1"')}${c.el('p', `${A}.lead`, 'class="lead"')}<ul class="points">${a.points.map((_: any, n: number) => c.el('li', `${A}.points.${n}`)).join('')}</ul><div class="act"><a class="btn" href="#enquire" data-s="${A}.cta">${c.t(`${A}.cta`)}</a><a class="link" href="/en/services/${v.slug}/" data-s="page.home.more">${c.t('page.home.more')}</a></div>`)}
${form(c, { topic: v.id, part: a.act.slice(2), campaign: a.code || '' })}</main>` }); };
export const contact = (c: Page, o: { topic?: string; done?: string; error?: string } = {}) => layout(c, { title: c.raw('page.contact.title'), about: describe(c.raw('page.contact.lead'), c.raw('page.contact.f2'), c.raw('page.contact.f3')), cls: 'plain', form: true, seo: { type: 'ContactPage', nodes: [crumbs('/en/contact/', ['Contact', '/en/contact/'])] }, main: `<main id="main">${form(c, { h: 'h1', ...o })}</main>` });
export const legal = (c: Page, key: string) => { const b = c.s.legal[key]; return layout(c, { title: b.title, about: listed(b.headline, b.sections.map((x: any) => x[0])), cls: 'plain', seo: { nodes: [crumbs(c.path, [b.title, c.path])] }, main: `<main id="main" lang="en" dir="ltr"><article class="sheet top essay law" data-zone="paper"><div class="wrap"><header class="title"><h1 tabindex="-1">${esc(b.headline)}</h1><p class="meta">${esc(b.title)}. ${esc(b.status)}. Notice ${LEGAL.notice}.</p></header><div class="prose">${b.sections.map(([t, ps]: [string, string[]]) => `<section><h2>${esc(t)}</h2>${ps.map(p => `<p>${esc(p)}</p>`).join('')}</section>`).join('')}</div></div></article></main>` }); };
/* an address with nothing behind it (404), or one that was withdrawn (410) */
export const nothing = (c: Page, gone: boolean) => { const P = `page.${gone ? 'gone' : 'missing'}`; return layout(c, { title: c.raw(`${P}.title`), about: c.raw(`${P}.lead`), city: true, index: false, still: 's1', cls: 'index', main: `<main>${room(0, `${c.el('h1', `${P}.headline`, 'tabindex="-1"')}${c.el('p', `${P}.lead`, 'class="lead"')}<ol class="floors">${c.s.services.map(v => `<li><a href="/en/services/${v.slug}/" data-at="${v.k}"><b data-s="${v.id}.name">${c.t(`${v.id}.name`)}</b></a></li>`).join('')}</ol><div class="act"><a class="btn" href="/en/contact/" data-s="ui.contact">${c.t('ui.contact')}</a><a class="link" href="/en/" data-s="ui.back">${c.t('ui.back')}</a></div>`)}</main>` }); };
export { nameOf };
