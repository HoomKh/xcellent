/* On every page: words and language, the menu, privacy choices, the enquiry, and the way in to the guide. */
window.X = (() => {
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], root = document.documentElement, D = JSON.parse($('#x').textContent);
const store = (k, v) => { try { if (v === undefined) return JSON.parse(sessionStorage.getItem(k)); v === null ? sessionStorage.removeItem(k) : sessionStorage.setItem(k, JSON.stringify(v)); } catch { return null; } };
const at = D.base || ''; // the folder the site lives in, when it is not the root
/* the browser accepts markup and script addresses from this one policy only: our own drawings, and our own files */
const SAFE = window.trustedTypes?.createPolicy('xc', { createHTML: s => { if (/<\/?(script|iframe|object|embed|link|style|base|form|meta|img)|\son\w+\s*=|javascript:/i.test(s)) throw new TypeError('markup refused'); return s; }, createScriptURL: s => { const u = new URL(s, location.href); if (u.origin !== location.origin || !u.pathname.startsWith(at + '/a/') || !/^[\w-]+\.js$/.test(u.pathname.slice(at.length + 3))) throw new TypeError('script refused'); return u.href; } }), html = s => SAFE ? SAFE.createHTML(s) : s;
const load = (src, css) => new Promise((yes, no) => { const e = document.createElement(css ? 'link' : 'script'); if (css) { e.rel = 'stylesheet'; e.href = src; } else e.src = SAFE ? SAFE.createScriptURL(src) : src; e.onload = yes; e.onerror = no; document.head.append(e); });
/* a copy made of files has no server. There one more file answers instead, in this browser */
let local = null; const post = async (url, body, ms = 15000) => { if (D.a.local) { await (local ??= load(D.a.local)); return LOCAL(url, body); } const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(ms) }); return { status: r.status, data: await r.json().catch(() => ({})) }; };

/* ---- words ---- */
const EN = { ...D.words }; let TR = {}, heard = {}; const on = (e, f) => (heard[e] ??= []).push(f), tell = (e, v) => (heard[e] || []).forEach(f => f(v));
const DIGITS = { fa: '۰۱۲۳۴۵۶۷۸۹', ar: '٠١٢٣٤٥٦٧٨٩', ur: '۰۱۲۳۴۵۶۷۸۹' }, num = x => { const d = DIGITS[root.lang]; return d ? String(x).replace(/\d/g, n => d[n]) : String(x); };
const fill = (s, v) => v ? s.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '') : s, t = (id, v) => fill(TR[id] ?? EN[id] ?? '', v);
const date = iso => new Intl.DateTimeFormat(root.lang + '-u-ca-gregory' + (DIGITS[root.lang] ? '-nu-' + { fa: 'arabext', ar: 'arab', ur: 'arabext' }[root.lang] : ''), { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(iso));
const keep = (r = document) => $$('[data-s]', r).forEach(e => { if (!e.dataset.v) EN[e.dataset.s] ??= e.textContent; });
const put = (r = document) => { $$('time[datetime]', r).forEach(e => { e.dataset.e ??= e.textContent; e.textContent = root.lang === 'en' ? e.dataset.e : date(e.dateTime); }); $$('[data-s]', r).forEach(e => { const s = e.dataset.s; if (e.dataset.v) { e.dataset.e ??= e.textContent; const v = JSON.parse(e.dataset.v); e.textContent = TR[s] ? fill(TR[s], Object.fromEntries(Object.entries(v).map(([k, x]) => [k, num(x)]))) : e.dataset.e; } else { const w = TR[s] ?? EN[s]; if (w !== undefined && e.textContent !== w) e.textContent = w; } }); };
keep();

/* ---- language: words and direction change. The address, the place on the page and everything typed stay ---- */
const bar = $('.auto-bar'), opener = $('.tongue .open'), label = $('span', opener); let wanted = 'en', askNo = 0;
const say = (text, off) => { bar.hidden = !text; $('span', bar).textContent = text || ''; $('button', bar).hidden = !!off; };
const show = lang => { const l = D.langs.find(x => x.code === lang); tell('before'); root.lang = lang; root.dir = l?.dir || 'ltr'; root.classList.toggle('tr', lang !== 'en'); label.textContent = l ? l.name : 'Translate'; label.lang = l ? l.code : 'en'; $$('[data-lang]').forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === lang)); put(); tell('lang', lang); };
const more = async ids => { const need = ids.filter(i => !(i in TR)); if (root.lang === 'en' || !need.length) return; try { const r = await post(D.preview ? '/staff/translate' : '/api/translate', { lang: root.lang, ids: need, ...D.preview }); if (r.status === 200) Object.assign(TR, r.data.text); } catch {} };
const speak = async lang => { wanted = lang; const n = ++askNo; if (lang === 'en') { TR = {}; store('xc-lang', null); show('en'); say(''); return; }
  root.classList.add('turning'); opener.setAttribute('aria-busy', 'true'); let r; try { r = await post(D.preview ? '/staff/translate' : '/api/translate', { lang, path: D.path, any: 1, ...D.preview }, 12000); } catch { r = { status: 0 }; } if (n !== askNo) return;
  root.classList.remove('turning'); opener.removeAttribute('aria-busy'); if (r.status !== 200 || r.data.status === 'fallback') { TR = {}; if (root.lang !== 'en') show('en'); store('xc-lang', null); return say(EN['ui.autoOff'], true); }
  TR = r.data.text; store('xc-lang', lang); show(lang); say(t('ui.auto')); };
const drop = (btn, box, then) => { const to = v => { box.hidden = !v; btn.setAttribute('aria-expanded', v); then?.(v); }; btn.addEventListener('click', () => { to(box.hidden); if (!box.hidden) $('[aria-pressed="true"], a, button', box)?.focus(); }); document.addEventListener('keydown', e => { if (e.key === 'Escape' && !box.hidden) { to(false); btn.focus({ preventScroll: true }); } }); document.addEventListener('pointerdown', e => { if (!box.hidden && !box.contains(e.target) && !btn.contains(e.target)) to(false); }); box.addEventListener('focusout', e => { if (e.relatedTarget && !box.contains(e.relatedTarget) && !btn.contains(e.relatedTarget)) to(false); }); return to; };
const langs = drop(opener, $('#langs')), menuBtn = $('.more'), menu = drop(menuBtn, $('#menu'), v => { root.classList.toggle('menu-on', v); const w = $('span', menuBtn); w.dataset.s = v ? 'ui.close' : 'ui.menu'; w.textContent = t(w.dataset.s); }); $('#menu').addEventListener('click', e => { if (e.target.closest('a')) menu(false); });
document.addEventListener('click', e => { const b = e.target.closest('[data-lang]'); if (!b) return; const inMenu = b.closest('#menu'); langs(false); menu(false); if (b.dataset.lang !== root.lang) speak(b.dataset.lang); if (!b.closest('.auto-bar')) (inMenu ? menuBtn : opener).focus({ preventScroll: true }); });

/* ---- privacy choices: nothing is on until somebody turns it on, and nothing is remembered before that ---- */
const NOTICE = 'v1.2'; let C = null; try { C = JSON.parse(localStorage.getItem('xc-choices')); } catch {} const allowed = () => !!C?.analytics, box = $('#choices');
const sent = () => store('xc-refs') || [];
const choose = (analytics, marketing) => { C = { analytics, marketing, notice: NOTICE, at: new Date().toISOString(), id: C?.id || crypto.randomUUID() }; try { localStorage.setItem('xc-choices', JSON.stringify(C)); } catch {} for (const [purpose, granted] of [['analytics', analytics], ['marketing', marketing]]) { post('/api/consent', { subject: C.id, purpose, granted, notice: NOTICE }).catch(() => 0); if (!granted) for (const subject of sent()) post('/api/consent', { subject, purpose, granted: false }).catch(() => 0); } if (!analytics) store('xc-src', null); else source(); if (enq) { enq.analytics.checked = analytics; enq.marketing.checked = marketing; } };
document.addEventListener('click', e => { if (!e.target.closest('[data-open="choices"]')) return; const f = $('form', box); f.analytics.checked = allowed(); f.marketing.checked = !!C?.marketing; $('.hint', box).hidden = true; box.showModal(); });
$('form', box).addEventListener('submit', e => { if (e.submitter?.value !== 'save') return; e.preventDefault(); const f = e.target; choose(f.analytics.checked, f.marketing.checked); const h = $('.hint', box); h.hidden = false; h.textContent = EN['ui.saved']; });
/* where a visit came from. Read from the address, and kept for the visit only if analytics is on */
const url = new URLSearchParams(location.search), here = () => ({ campaign: $('#enq')?.dataset.campaign || url.get('c') || '', channel: (url.get('ch') || url.get('utm_source') || '').slice(0, 40) });
const source = () => { const now = here(), had = store('xc-src'), s = now.campaign || now.channel ? { campaign: now.campaign || had?.campaign || '', channel: now.channel || had?.channel || '' } : had || now; if (allowed()) store('xc-src', s); return s; };
const track = (name, service) => { if (allowed() && !D.a.local) post('/api/event', { consent: true, name, service, ...source(), lang: root.lang }).catch(() => 0); };
if (allowed()) { source(); track($('#enq')?.dataset.campaign ? 'campaign_visit' : 'page_view'); }

/* ---- the enquiry ---- */
const enq = $('#enq'); let formKey = crypto.randomUUID(), begun = false;
const parts = () => { const v = enq.topic.value; $$('.parts', enq).forEach(f => { const yes = f.dataset.for === v; f.hidden = f.disabled = !yes; }); };
const topic = (id, part) => { if (!enq) return; const r = $(`[name=topic][value="${id}"]`, enq); if (!r || r.disabled) return; r.checked = true; parts(); if (part) { const p = $(`.parts[data-for="${id}"] [value="${part}"]`, enq); if (p) p.checked = true; } };
/* an activity that has just been withdrawn leaves the open page too */
let version = D.version; const check = async () => { if (document.hidden || D.a.local) return; try { const r = await (await fetch('/api/state')).json(); if (r.version === version) return; version = r.version; const live = new Map(r.topics.map(x => [x.id, x.on])); for (const x of D.topics) { const now = live.get(x.id) || [], goneAll = !now.length; $$(`[data-topic="${x.id}"], [name=topic][value="${x.id}"]`).forEach(e => { const w = e.closest('label') || e; if (goneAll && e.checked) topic(''); w.hidden = goneAll; if ('disabled' in e) e.disabled = goneAll; }); for (const p of ['A', 'B']) if (x.on.includes(x.id + p) && !now.includes(x.id + p)) $$(`.parts[data-for="${x.id}"] [value="${p}"], [data-topic="${x.id}"][data-part="${p}"]`).forEach(e => { (e.closest('label') || e).hidden = true; if ('disabled' in e) { e.disabled = true; e.checked = false; } }); } tell('state', live); } catch {} };
document.addEventListener('visibilitychange', check); setInterval(check, 45000);
if (enq) {
  const asked = url.get('topic'); if (asked) topic(asked.slice(0, 2), asked.slice(2));
  parts(); enq.addEventListener('change', e => { if (e.target.name === 'topic') parts(); }); enq.addEventListener('input', () => { if (!begun) { begun = true; track('enquiry_started', enq.topic.value); } }); if (allowed()) enq.analytics.checked = true;
  const out = $('#done'), btn = $('.send .btn', enq), need = $$('[required]', enq), bad = x => !x.value.trim() || !x.checkValidity(); const note = (lines, cls, extra) => { out.className = 'wide done ' + (cls || ''); out.replaceChildren(...lines.map(w => { const p = document.createElement('p'); p.f = [].concat(w); p.textContent = t(...p.f); return p; })); if (extra) { const b = document.createElement('button'); b.type = 'button'; b.className = 'link'; b.dataset.s = extra[0]; b.textContent = t(extra[0]); b.onclick = extra[1]; out.append(b); } };
  on('lang', () => $$('p', out).forEach(p => { p.textContent = t(...p.f); }));
  const go = async e => { e?.preventDefault(); const wrong = need.filter(bad); need.forEach(x => x.setAttribute('aria-invalid', bad(x))); if (wrong.length) { note(['ui.miss'], 'no'); return wrong[0].focus(); }
    const f = Object.fromEntries(new FormData(enq)), an = enq.analytics.checked; btn.disabled = true; btn.textContent = t('ui.sending'); let r; try { r = await post('/api/enquiry', { ...f, analytics: an, marketing: enq.marketing.checked, callback: enq.callback.checked, lang: root.lang, form_key: formKey, ...(an ? source() : {}) }); } catch { r = { status: 0, data: {} }; }
    btn.disabled = false; btn.textContent = t('ui.send'); if (r.data.demo) { note(['ui.demo'], 'yes'); return out.focus({ preventScroll: true }); } if (r.status === 200 && r.data.ref) { store('xc-refs', [...sent(), r.data.ref].slice(-5)); if (an && !allowed()) choose(true, enq.marketing.checked); enq.classList.add('sent'); note([['ui.done', { r: r.data.ref }], 'ui.done2'], 'yes', ['ui.another', () => { enq.classList.remove('sent'); enq.message.value = ''; formKey = crypto.randomUUID(); out.replaceChildren(); enq.message.focus(); }]); tell('sent', r.data.ref); return out.focus({ preventScroll: true }); }
    if (r.status === 409) { note(['ui.stale'], 'no'); version = 0; await check(); return $('[name=topic]:not(:disabled)', enq).focus({ preventScroll: true }); }
    if (r.status === 400) { note(['ui.miss'], 'no'); return; } note(['ui.fail'], 'no', ['ui.retry', () => go()]); }; // the same key goes with the retry, so it can never become two
  enq.addEventListener('submit', go);
}
document.addEventListener('click', e => { const a = e.target.closest('[data-topic]'); if (a) topic(a.dataset.topic, a.dataset.part); });

/* ---- the guide loads after the page has settled ---- */
let guide = null; const getGuide = () => guide ??= Promise.all([load(D.a.guideCss, 1), load(D.a.guide)]).then(() => window.GUIDE); const calm = f => 'requestIdleCallback' in window ? requestIdleCallback(f, { timeout: 2500 }) : setTimeout(f, 900);
if (!D.preview) addEventListener('load', () => setTimeout(() => calm(getGuide), 500));
const first = D.preview ? url.get('lang') : store('xc-lang'); if (first && D.langs.some(l => l.code === first)) { setTimeout(() => root.classList.remove('turning'), 900); speak(first); }
return { $, $$, D, t, num, on, put, more, speak, post, store, topic, track, load, html, getGuide, EN, get lang() { return root.lang; } };
})();
