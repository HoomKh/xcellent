/* The one door to the public. Pages, menus, the form, the sitemap, the API, translations and the guide all read the snapshot made here,
   so something that is withdrawn is gone from all of them in the same instant. Nothing public reads the database directly. */
import { q, setting, setSetting, sha } from './db.ts';
import type { Service, Article, Campaign, Answer } from './seed/content.ts';
import { UI, LINES, LEGAL } from './seed/content.ts';

export type Seg = { id: string; text: string; doc: string; rev: number };
export type LiveService = Service & { on: string[]; rev: number; modified: string };
export type Route = { path: string; type: string; doc: string; key: string; title: string; about: string; index: boolean; act?: string; rev: number; modified: string };
export type Topic = { act: string; service: string; k: number };
export type Snap = {
  version: number; acts: Set<string>; services: LiveService[]; articles: (Article & Meta)[]; campaigns: (Campaign & Meta)[]; pages: Record<string, any>; legal: Record<string, any>; answers: Answer[]; answersRev: number;
  seg: Map<string, Seg>; routes: Map<string, Route>; topics: Topic[];
};
type Meta = { rev: number; modified: string; doc: string; listed: boolean };
type Opt = { doc?: string; body?: any };

const SKIP = new Set(['id', 'k', 'slug', 'act', 'code', 'expires', 'audience', 'market', 'author', 'reviewer', 'reviewed', 'evidence', 'on', 'rev', 'modified', 'solo', 'onlyA', 'onlyB', 'doc', 'listed']);
export const flatten = (v: any, id: string, out: [string, string][] = []) => { if (typeof v === 'string') { if (v) out.push([id, v]); } else if (Array.isArray(v)) v.forEach((x, i) => flatten(x, `${id}.${i}`, out)); else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) if (!SKIP.has(k)) flatten(x, `${id}.${k}`, out); return out; };

/* a service with one part switched off: the other part's words, without the pieces that belonged to the one that left */
const trim = (s: Service, on: string[]): Service => {
  if (!s.parts || on.length === 2) return s;
  const keep = on[0].slice(-1) as 'A' | 'B', gone = (keep === 'A' ? s.onlyB : s.onlyA) || [], c: any = structuredClone(s); Object.assign(c, s.solo?.[keep]); c.parts = { [keep]: s.parts[keep] };
  for (const g of gone) { const [key, i] = g.split('.'); if (i === undefined) c[key] = key === 'sample' ? null : []; else c[key] = c[key].map((x: any, n: number) => n === +i ? null : x); }
  for (const key of ['limits', 'steps']) c[key] = c[key].filter(Boolean); return c;
};

export const build = (o: Opt = {}): Snap => {
  const acts = new Set(q.all('SELECT id FROM activity WHERE live = 1').map(r => r.id as string)), t = new Date().toISOString();
  const rows = q.all(`SELECT d.*, r.body, r.n, r.approved_at FROM doc d JOIN revision r ON r.doc = d.id AND r.n = d.live_rev WHERE d.status = 'live' AND (d.expires_at IS NULL OR d.expires_at > ?) ORDER BY d.rowid`, t);
  if (o.doc) { const d = q.get('SELECT * FROM doc WHERE id = ?', o.doc)!, at = rows.findIndex(r => r.id === o.doc), row = { ...d, body: JSON.stringify(o.body), n: 0, approved_at: t }; if (at < 0) rows.push(row); else rows[at] = row; if (d.act) acts.add(d.act); }
  const snap: Snap = { version: setting('gate', 1), acts, services: [], articles: [], campaigns: [], pages: {}, legal: {}, answers: [], answersRev: 1, seg: new Map(), routes: new Map(), topics: [] };
  const seg = (doc: string, rev: number, id: string, v: any) => { for (const [k, text] of flatten(v, id)) snap.seg.set(k, { id: k, text, doc, rev }); };
  const route = (r: Omit<Route, 'modified'> & { modified?: string }) => snap.routes.set(r.path, { modified: t, ...r } as Route);
  for (const [doc, set] of [['ui', UI], ['line', LINES]] as const) for (const [k, text] of Object.entries(set)) snap.seg.set(`${doc}.${k}`, { id: `${doc}.${k}`, text, doc, rev: 1 }); seg('ui', 1, 'legal.company', LEGAL.company);
  for (const r of rows) {
    const b = JSON.parse(r.body), rev = r.n, modified = r.approved_at || t; if (r.act && !acts.has(r.act)) continue;
    if (r.type === 'service') {
      const on = b.parts ? ['A', 'B'].map(p => b.id + p).filter(x => acts.has(x)) : acts.has(b.id) ? [b.id] : []; if (!on.length) continue;
      const s = trim(b, on); snap.services.push({ ...s, on, rev, modified }); seg(r.id, rev, b.id, s); route({ path: `/en/services/${b.slug}/`, type: 'service', doc: r.id, key: b.id, title: s.name, about: s.lead, index: true, rev, modified });
    } else if (r.type === 'article') { const slug = r.slug; snap.articles.push({ ...b, slug, rev, modified, doc: r.id, listed: !!r.listed }); seg(r.id, rev, `art.${slug}`, b); route({ path: `/en/insights/${slug}/`, type: 'article', doc: r.id, key: slug, title: b.title, about: b.summary, index: !!r.listed, act: r.act, rev, modified }); }
    else if (r.type === 'campaign') { const slug = r.slug; snap.campaigns.push({ ...b, slug, code: r.code, rev, modified, doc: r.id, listed: !!r.listed }); seg(r.id, rev, `cam.${slug}`, b); route({ path: `/en/campaigns/${slug}/`, type: 'campaign', doc: r.id, key: slug, title: b.title, about: b.lead, index: false, act: r.act, rev, modified }); }
    else if (r.type === 'page') { snap.pages[r.slug] = b; seg(r.id, rev, `page.${r.slug}`, b); if (!['missing', 'gone'].includes(r.slug)) route({ path: r.slug === 'home' ? '/en/' : `/en/${r.slug}/`, type: r.slug === 'home' ? 'home' : 'page', doc: r.id, key: r.slug, title: r.slug === 'home' ? b.h1 : b.title, about: b.lead, index: true, rev, modified }); }
    else if (r.type === 'legal') { snap.legal[r.slug] = b; route({ path: `/en/${r.slug}/`, type: 'legal', doc: r.id, key: r.slug, title: b.title, about: b.headline, index: true, rev, modified }); }
    else if (r.type === 'answers') { snap.answers = b.list.filter((a: Answer) => !a.act || acts.has(a.act)); snap.answersRev = rev; for (const a of snap.answers) { snap.seg.set(`ans.${a.id}.q`, { id: `ans.${a.id}.q`, text: a.q, doc: r.id, rev }); snap.seg.set(`ans.${a.id}.a`, { id: `ans.${a.id}.a`, text: a.a, doc: r.id, rev }); } }
  }
  snap.services.sort((a, b) => a.k - b.k);
  snap.topics = snap.services.flatMap(s => s.on.map(act => ({ act, service: s.id, k: s.k })));
  return snap;
};

let live: Snap | null = null; const listeners: ((s: Snap) => void)[] = [];
export const site = (): Snap => live ??= build();
export const onChange = (f: (s: Snap) => void) => { listeners.push(f); };
/* every public change ends here: new version number, new snapshot, every cache told */
export const changed = () => { setSetting('gate', setting('gate', 1) + 1); live = build(); listeners.forEach(f => f(live!)); return live; };
export const reload = () => { live = null; const s = site(); listeners.forEach(f => f(s)); return s; };
export const etag = (s: Snap, extra = '') => `"${s.version}-${sha(extra, 8)}"`;
/* what a topic code means today: null when the activity is not offered */
export const topicOf = (act: string, s = site()) => s.topics.find(t => t.act === act) || null;
export const nameOf = (act: string, s = site()) => { const sv = s.services.find(x => act.startsWith(x.id)); if (!sv) return act; const p = act.slice(2) as 'A' | 'B' | ''; return p && sv.on.length > 1 && sv.parts ? `${sv.short}: ${sv.parts[p][0]}` : sv.name; };
