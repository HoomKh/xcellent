import { esc, type Page } from './html.ts';
import { LEGAL } from '../seed/content.ts';
type Opt = { topic?: string; part?: string; campaign?: string; h?: string; title?: string; lead?: string; done?: string; error?: string };
/* the enquiry. One form for the whole site; it also works without scripts */
export const form = (c: Page, o: Opt = {}) => { const s = c.s, first = o.topic ?? (s.services.find(x => x.id === 'S4') || s.services[0])?.id ?? '', h = o.h || 'h2';
  const floor = (id: string, seg: string, cls = '') => `<label${cls}><input type="radio" name="topic" value="${id}"${id === first ? ' checked' : ''}><span class="floor">${c.sp(seg)}</span></label>`;
  const field = (n: string, seg: string, attrs = '', cls = 'in') => `<p class="${cls}"><label for="f-${n}" data-s="${seg}">${c.t(seg)}</label><input id="f-${n}" name="${n}" ${attrs}></p>`;
  return `<section class="light" id="enquire" data-zone="paper" aria-labelledby="eh">
  <form id="enq" method="post" action="/en/contact/" novalidate${o.campaign ? ` data-campaign="${esc(o.campaign)}"` : ''}>
    <div class="about">
      ${c.el(h, o.title || 'page.contact.headline', 'id="eh" tabindex="-1"')}
      <ul class="facts">${['f1', 'f2', 'f3'].map(f => c.el('li', `page.contact.${f}`)).join('')}</ul>
    </div>
    <fieldset class="tower"><legend data-s="ui.about2">${c.t('ui.about2')}</legend>
      ${s.services.map(v => floor(v.id, `${v.id}.short`)).join('\n      ')}
      ${floor('', 'ui.general', ' class="else"')}
    </fieldset>
    <div class="fields">
      ${o.done || o.error ? `<div class="wide done${o.error ? ' no' : ''}" role="status">${o.done || o.error}</div>` : ''}
      ${s.services.filter(v => v.on.length > 1).map(v => `<fieldset class="pick wide parts" data-for="${v.id}" hidden disabled>${c.el('legend', 'page.home.part')}${(['A', 'B'] as const).map((p, i) => `<label><input type="radio" name="part" value="${p}"${p === (o.part || 'A') ? ' checked' : ''}>${c.sp(`${v.id}.parts.${p}.0`)}</label>`).join('')}</fieldset>`).join('')}
      ${field('name', 'ui.fName', 'autocomplete="name" maxlength="120" required')}
      ${field('email', 'ui.fMail', 'type="email" autocomplete="email" maxlength="200" required')}
      <p class="in wide"><label for="f-role" data-s="ui.fRole">${c.t('ui.fRole')}</label><select id="f-role" name="role">${['investor', 'rep', 'company', 'other'].map(r => `<option value="${r}" data-s="ui.r_${r}">${c.t(`ui.r_${r}`)}</option>`).join('')}</select></p>
      <p class="in wide"><label for="f-message" data-s="ui.fMsg">${c.t('ui.fMsg')}</label><textarea id="f-message" name="message" rows="4" maxlength="4000" dir="auto" required></textarea></p>
      <details class="wide extra"><summary><span data-s="ui.more">${c.t('ui.more')}</span></summary><div class="fields">
        ${field('market', 'ui.fMarket', 'maxlength="120" dir="auto"')}${field('timing', 'ui.fTiming', 'maxlength="120" dir="auto"')}
        ${field('organisation', 'ui.fOrg', 'autocomplete="organization" maxlength="160" dir="auto"')}${field('phone', 'ui.fPhone', 'type="tel" autocomplete="tel" maxlength="40"')}
        <p class="wide"><label class="tick"><input type="checkbox" name="callback">${c.sp('ui.fCall')}</label></p></div></details>
      <div class="wide consent" lang="en" dir="ltr"><p>${esc(LEGAL.noticeText)}</p>
        <label class="tick"><input type="checkbox" name="analytics"><span>${esc(LEGAL.analytics)}</span></label>
        <label class="tick"><input type="checkbox" name="marketing"><span>${esc(LEGAL.marketing)}</span></label></div>
      <p class="trap" aria-hidden="true"><label>Leave this empty<input name="website" tabindex="-1" autocomplete="off"></label></p>
      <p class="wide send"><button class="btn" type="submit" data-s="ui.send">${c.t('ui.send')}</button>${c.sp('ui.sendNote')}</p>
      <div class="wide done" id="done" role="status" tabindex="-1"></div>
    </div>
  </form>
</section>`; };
