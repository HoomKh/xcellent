/* The private panel. One session check, one rights check per page and per action, nothing cached, nothing indexed. */
import { body, go, json, sameSite, send, Bad, type Req, type Res } from '../server.ts';
import { randomUUID } from 'node:crypto';
import { DEMO, SITE_URL } from '../config.ts';
import { knock, wrong } from '../guard.ts';
import { audit, q, type Who } from '../db.ts';
import { demoIn, enrol, may, newSecret, signIn, signOut, whoIs, type Right } from '../auth.ts';
import { Refused, revision } from '../content.ts';
import { build, site } from '../gate.ts';
import { draw } from '../render/public.ts';
import { translate } from '../translate.ts';
import { langOn } from '../settings.ts';
import { exportCsv, csv } from '../report.ts';
import { esc, shell, door, second } from './ui.ts';
import * as W from './work.ts';
import * as C from './content.ts';
import * as S from './system.ts';
import * as Q from './search.ts';
type F = Record<string, string>; type View = { title: string; html: string } | null;

const PAGES: Record<string, { at?: string; right: Right | ''; title?: string; view: (f: F, w: Who) => string | View }> = {
  '': { right: '', title: 'Today', view: (_f, w) => W.today(w) }, enquiries: { right: 'enquiries', title: 'Enquiries', view: f => W.enquiries(f) }, enquiry: { at: 'enquiries', right: 'enquiries', view: f => W.one(f.id) }, reports: { right: 'reports', title: 'Reports', view: (f, w) => W.reports(f, w) },
  content: { right: 'see.content', title: 'Pages and articles', view: (_f, w) => C.content(w) }, doc: { at: 'content', right: 'see.content', view: (f, w) => C.doc(f.id, w) }, campaigns: { right: 'see.content', title: 'Campaigns', view: (_f, w) => C.campaigns(w) }, services: { right: 'see.content', title: 'What is offered', view: (_f, w) => C.services(w) },
  languages: { right: 'settings', title: 'Languages', view: () => S.languages() }, guide: { right: 'guide', title: 'Guide', view: () => S.guide() }, search: { right: 'settings', title: 'Search', view: () => Q.search() }, crm: { right: 'enquiries', title: 'CRM', view: () => W.crmPage() }, people: { right: 'access', title: 'People and access', view: (_f, w) => S.people(w) }, recovery: { right: 'recovery', title: 'Copies and recovery', view: (_f, w) => S.recovery(w) },
  control: { right: 'break', title: 'Control room', view: () => S.control() }, walk: { right: '', title: 'Walkthrough', view: () => S.walk() },
};
const NEED: Record<string, Right> = { 'reports/spend': 'spend', 'content/new': 'draft', 'content/ai': 'draft', 'doc/save': 'draft', 'doc/submit': 'draft', 'doc/clone': 'draft', 'doc/approve': 'approve', 'doc/return': 'approve', 'doc/publish': 'publish', 'doc/schedule': 'publish', 'doc/down': 'publish', 'services/set': 'withdraw' };
const needOf = (k: string): Right[] => NEED[k] ? [NEED[k]] : k === 'doc/set' ? ['draft', 'publish'] : k.startsWith('enquiry/') ? ['enquiries'] : k.startsWith('languages/') || k.startsWith('search/') ? ['settings'] : k.startsWith('guide/') ? ['guide'] : k.startsWith('people/') ? ['access'] : k.startsWith('recovery/') ? ['recovery'] : k.startsWith('control/') ? ['break'] : ['access'];
const POSTS = { ...W.posts, ...C.posts, ...S.posts, ...Q.posts };

const flashes = new Map<string, { t: string; bad: boolean; at: number }>(); // one line, shown once, never in an address
const say = (t: string, bad = false) => { const k = randomUUID().slice(0, 12); for (const [x, v] of flashes) if (v.at < Date.now() - 6e4) flashes.delete(x); flashes.set(k, { t, bad, at: Date.now() }); return `xf=${k}; Path=/staff/; HttpOnly; SameSite=Lax; Max-Age=60`; };
const cookie = (t: string, age = 28800) => `xc=${t}; Path=/staff/; HttpOnly; SameSite=Lax; Max-Age=${age}${SITE_URL.startsWith('https:') ? '; Secure' : ''}`;
const HTML = 'text/html; charset=utf-8', NO = { 'x-robots-tag': 'noindex' };
/* outside demo mode nobody gets further than this until a second step is on */
const waiting = new Map<string, string>(), waitFor = (id: string) => { let s = waiting.get(id); if (!s) waiting.set(id, s = newSecret()); return s; };
const staffList = () => q.all('SELECT id, name, role FROM staff WHERE active = 1 ORDER BY rowid LIMIT 12');
/* where a form came from inside the panel, so a refusal lands on the page it belongs to */
const back = (rq: Req) => { try { const u = new URL(String(rq.headers.referer)); if (u.host === rq.headers.host && u.pathname.startsWith('/staff/')) return u.pathname + u.search; } catch {} return '/staff/'; };

export const staff = async (rq: Req, rs: Res, demo: boolean) => {
  const p = rq.path.replace(/^\/staff\/?/, '').replace(/\/$/, ''), who = whoIs(rq.cookies.xc), f: F = Object.fromEntries(rq.q);
  if (rq.path === '/staff') return go(rs, '/staff/');
  if (rq.method === 'POST') { sameSite(rq); if (!rq.headers.origin && !rq.headers['sec-fetch-site']) throw new Bad(403, 'This request did not say where it came from.'); const raw = await body(rq, 3e5), b: F = String(rq.headers['content-type']).startsWith('application/json') ? (() => { try { return JSON.parse(raw); } catch { throw new Bad(400, 'That is not valid JSON'); } })() : Object.fromEntries(new URLSearchParams(raw));
    if (p === 'demo') { if (!demo) throw new Bad(404, 'Not found'); signOut(rq.cookies.xc); const t = demoIn(String(b.who)); if (!t) return send(rq, rs, 403, door({ demo, staff: staffList(), error: 'This person has no access any more. The administrator can give it back.' }), HTML, NO); const to = /^[\w-]*\/?(\?[\w=&%:.-]*)?(#[\w-]+)?$/.test(b.to || '') ? b.to || '' : ''; return go(rs, '/staff/' + to, { 'set-cookie': cookie(t) }); }
    if (p === 'in') { knock(rq.ip, String(b.email || '')); const r = signIn(String(b.email || ''), String(b.pass || '').slice(0, 200), String(b.code || '')); if (!('token' in r) && !/^Enter/.test(r.error)) wrong(String(b.email || '')); return 'token' in r ? go(rs, '/staff/', { 'set-cookie': cookie(r.token) }) : send(rq, rs, 401, door({ demo, staff: staffList(), error: r.error, code: /code/i.test(r.error), email: b.email }), HTML, NO); }
    if (p === 'out' || p === 'switch') { signOut(rq.cookies.xc); return go(rs, '/staff/', { 'set-cookie': cookie('', 0) }); }
    if (!who) return go(rs, '/staff/');
    if (p === 'second') { if (who.second) return go(rs, '/staff/'); const s = waiting.get(who.id); if (!s || !enrol(who, s, String(b.code || ''))) return send(rq, rs, 400, second(waitFor(who.id), 'That code is not right. Codes change every 30 seconds.'), HTML, NO); waiting.delete(who.id); return go(rs, '/staff/'); }
    if (!DEMO && !who.second) return go(rs, '/staff/');
    if (!DEMO && /^control\//.test(p)) throw new Bad(404, 'Not found');
    if (p === 'translate') { if (!may(who, 'see.content')) throw new Bad(403, 'Not allowed'); const x = b as any, lang = String(x.lang || ''), r = revision(String(x.doc), Number(x.n)); if (!langOn(lang) || !r) throw new Bad(400, 'Nothing to show'); const d = q.get('SELECT * FROM doc WHERE id = ?', r.doc)!, snap = build({ doc: r.doc, body: JSON.parse(r.body) }); return json(rq, rs, 200, await translate(lang, Array.isArray(x.ids) ? x.ids.slice(0, 80).map(String) : draw(C.pathOf(d), snap).ids, { snap, send: r.state === 'approved' })); }
    const run = POSTS[p]; if (!run) throw new Bad(404, 'Not found');
    if (!needOf(p).some(r => may(who, r))) { if (rq.headers['sec-fetch-dest'] === 'document') return go(rs, back(rq), { 'set-cookie': say('Your role may not do that.', true) }); throw new Bad(403, 'Your role may not do that.'); }
    try { const [to, t] = await run(b, who, rq.cookies.xc); return go(rs, '/staff/' + to, { 'set-cookie': say(t) }); } catch (e: any) { if (!(e instanceof Refused)) { console.error(e); if (!/^[A-Z][^{}]{4,120}\.$/.test(e.message || '')) throw e; } return go(rs, back(rq), { 'set-cookie': say(e.message, true) }); } }
  if (rq.method !== 'GET' && rq.method !== 'HEAD') throw new Bad(405, 'Not allowed');
  if (!who) return p && !(p in PAGES) ? go(rs, '/staff/') : p ? go(rs, '/staff/') : send(rq, rs, 200, door({ demo, staff: staffList() }), HTML, NO);
  if (!DEMO && !who.second) return send(rq, rs, 200, second(waitFor(who.id)), HTML, NO);
  if (!DEMO && (p === 'control' || p === 'walk')) throw new Bad(404, 'Not found');
  if (p === 'export.csv') { if (!may(who, 'reports')) throw new Bad(403, 'Not allowed'); return send(rq, rs, 200, exportCsv(W.filterOf(f)), 'text/csv; charset=utf-8', { ...NO, 'content-disposition': 'attachment; filename="xcellent-enquiries.csv"' }); }
  if (p === 'example.csv') return send(rq, rs, 200, csv(['ref', 'at', 'pipeline', 'service', 'channel', 'campaign', 'lang', 'qualified', 'held', 'signed'], [{ ref: 'XC-EXAMPLE1', at: '2027-01-11T08:20:00.000Z', pipeline: 'investor', service: 'S4', channel: 'linkedin', campaign: 'XC-TEST', lang: 'en', qualified: 1, held: '2027-01-19T10:00:00.000Z', signed: '' }, { ref: 'XC-EXAMPLE2', at: '2027-01-12T11:05:00.000Z', pipeline: 'capital', service: 'S5', channel: 'unknown', campaign: '', lang: 'ar', qualified: 0, held: '', signed: '' }]), 'text/csv; charset=utf-8', { ...NO, 'content-disposition': 'attachment; filename="xcellent-example.csv"' });
  if (p === 'preview') { if (!may(who, 'see.content')) throw new Bad(403, 'Not allowed'); const r = revision(f.doc || '', Number(f.n)), d = r && q.get('SELECT * FROM doc WHERE id = ?', r.doc); if (!r || !d) throw new Bad(404, 'Not found'); const o = draw(C.pathOf(d), build({ doc: d.id, body: JSON.parse(r.body) }), { doc: d.id, n: r.n, note: `Preview of revision ${r.n}, ${r.state}. Only staff can see this page.` }); return send(rq, rs, o.status, o.html, HTML, NO); }
  const v = PAGES[p]; if (!v) return send(rq, rs, 404, shell(who, '', 'Not here', '<p>There is no such page in the panel.</p>'), HTML, NO);
  if (v.right && !may(who, v.right)) return send(rq, rs, 403, shell(who, '', 'Not for your role', `<p>This page is not part of your role. An administrator can change that under People and access.</p>`), HTML, NO);
  const r = v.view(f, who), out: View = typeof r === 'string' ? { title: v.title!, html: r } : r; const fl = flashes.get(rq.cookies.xf || ''); if (fl) flashes.delete(rq.cookies.xf);
  if (!out) return send(rq, rs, 404, shell(who, v.at || p, 'Not here', '<p>That item does not exist, or it was removed.</p>'), HTML, NO);
  rs.setHeader('x-robots-tag', 'noindex'); return send(rq, rs, 200, shell(who, v.at || p, out.title, out.html, fl ? fl.bad ? { bad: fl.t } : { flash: fl.t } : {}), HTML, fl ? { 'set-cookie': 'xf=; Path=/staff/; Max-Age=0' } : {}); };
void esc; void site;
