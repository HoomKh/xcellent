/* Drafting, review, approval, publishing. A revision is never edited after it is approved: a change is a new revision. */
import { q, tx, now, id, audit, type Who } from './db.ts';
import { changed, site } from './gate.ts';
import { recordWithdrawal } from './proof.ts';

export class Refused extends Error {}
const doc = (d: string) => { const r = q.get('SELECT * FROM doc WHERE id = ?', d); if (!r) throw new Refused('That item does not exist.'); return r; };
export const revisions = (d: string) => q.all('SELECT * FROM revision WHERE doc = ? ORDER BY n DESC', d);
export const revision = (d: string, n: number) => q.get('SELECT * FROM revision WHERE doc = ? AND n = ?', d, n);

export const saveDraft = (d: string, body: any, who: Who, o: { ai?: boolean; note?: string } = {}) => tx(() => {
  const last = q.get('SELECT * FROM revision WHERE doc = ? ORDER BY n DESC LIMIT 1', d), text = JSON.stringify(body);
  let n = last?.n ?? 0;
  if (last && last.state === 'draft') q.run('UPDATE revision SET body = ?, author = ?, ai = max(ai, ?), note = ?, at = ? WHERE doc = ? AND n = ?', text, who.name, o.ai ? 1 : 0, o.note ?? last.note, now(), d, n);
  else { n++; q.run('INSERT INTO revision (doc, n, body, state, author, ai, note, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', d, n, text, 'draft', who.name, o.ai ? 1 : 0, o.note ?? null, now()); }
  q.run('UPDATE doc SET updated_at = ?, status = CASE WHEN live_rev IS NULL THEN ? ELSE status END WHERE id = ?', now(), 'draft', d); audit(who, 'saved a draft', d, `revision ${n}${o.ai ? ', with AI help' : ''}`); return n;
});
export const submit = (d: string, who: Who) => { const r = q.get("SELECT n FROM revision WHERE doc = ? AND state = 'draft'", d); if (!r) throw new Refused('There is no draft to send.'); q.run("UPDATE revision SET state = 'submitted', author = coalesce(author, ?) WHERE doc = ? AND n = ?", who.name, d, r.n); if (!doc(d).live_rev) q.run("UPDATE doc SET status = 'review' WHERE id = ?", d); audit(who, 'sent for approval', d, `revision ${r.n}`); return r.n; };
export const decide = (d: string, yes: boolean, who: Who, note = '') => {
  const r = q.get("SELECT * FROM revision WHERE doc = ? AND state = 'submitted'", d); if (!r) throw new Refused('Nothing is waiting for approval.');
  if (yes && r.author === who.name) throw new Refused('The person who wrote it cannot approve it. Another approver has to.');
  q.run('UPDATE revision SET state = ?, approver = ?, approved_at = ?, note = ? WHERE doc = ? AND n = ?', yes ? 'approved' : 'draft', who.name, yes ? now() : null, note || r.note, d, r.n);
  if (!doc(d).live_rev) q.run('UPDATE doc SET status = ? WHERE id = ?', yes ? 'approved' : 'draft', d); audit(who, yes ? 'approved' : 'returned to the editor', d, `revision ${r.n}${note ? ': ' + note : ''}`); };
const newest = (d: string) => { const r = q.get("SELECT n FROM revision WHERE doc = ? AND state = 'approved' ORDER BY n DESC LIMIT 1", d); if (!r) throw new Refused('It needs an approved revision first.'); return r.n as number; };
export const publish = (d: string, who: Who | null, n = newest(d)) => { if (revision(d, n)?.state !== 'approved') throw new Refused('Only an approved revision can go live.'); q.run("UPDATE doc SET status = 'live', live_rev = ?, publish_at = NULL, updated_at = ? WHERE id = ?", n, now(), d); audit(who, 'published', d, `revision ${n}`); changed(); };
export const schedule = (d: string, at: string, who: Who) => { newest(d); const t = new Date(at); if (isNaN(+t) || +t < Date.now()) throw new Refused('Choose a time in the future.'); q.run("UPDATE doc SET publish_at = ?, status = CASE WHEN live_rev IS NULL THEN 'scheduled' ELSE status END WHERE id = ?", t.toISOString(), d); audit(who, 'scheduled', d, t.toISOString()); };
export const setDoc = (d: string, f: Record<string, any>, who: Who) => { const ok = ['owner', 'audience', 'market', 'expires_at', 'code', 'listed'], keys = Object.keys(f).filter(k => ok.includes(k)); if (!keys.length) return; try { q.run(`UPDATE doc SET ${keys.map(k => k + ' = ?').join(', ')}, updated_at = ? WHERE id = ?`, ...keys.map(k => f[k]), now(), d); } catch { throw new Refused('That campaign code is already in use.'); } audit(who, 'changed the settings', d, keys.join(', ')); if (doc(d).status === 'live') changed(); };
/* pause, withdraw, retire: all three take it off the site at once. They differ in what may happen next */
export const takeDown = (d: string, how: 'paused' | 'withdrawn' | 'retired', who: Who) => { const r = doc(d), before = site(); q.run('UPDATE doc SET status = ?, publish_at = NULL, updated_at = ? WHERE id = ?', how, now(), d); audit(who, how, d); const s = changed(); recordWithdrawal({ target: r.title, doc: d, who, before, after: s }); };
export const setActivity = (act: string, on: boolean, who: Who) => { const before = site(); q.run('UPDATE activity SET live = ?, changed_at = ?, changed_by = ? WHERE id = ?', on ? 1 : 0, now(), who.name, act); audit(who, on ? 'switched on' : 'withdrew', act); const s = changed(); if (!on) recordWithdrawal({ target: act, act, who, before, after: s }); };
const free = (type: string, base: string) => { let s = base, i = 2; while (q.get('SELECT 1 FROM doc WHERE type = ? AND slug = ?', type, s)) s = `${base}-${i++}`; return s; };
export const create = (type: string, slug: string, title: string, act: string | null, body: any, who: Who, o: Record<string, any> = {}) => tx(() => { const s = free(type, slug), d = `${type}:${s}`; let code = o.code || null; if (code) { let i = 2, c = code; while (q.get('SELECT 1 FROM doc WHERE code = ?', c)) c = `${code}-${i++}`; code = c; }
  q.run('INSERT INTO doc (id, type, slug, title, act, status, owner, audience, market, code, listed, expires_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', d, type, s, title, act, 'draft', o.owner || who.name, o.audience || null, o.market || null, code, o.listed ?? 1, o.expires_at || null, now(), now()); saveDraft(d, { ...body, slug: s }, who, o); return d; });
export const clone = (d: string, who: Who) => { const r = doc(d), last = revisions(d)[0], b = JSON.parse(last.body); b.title = `${b.title} (copy)`; const c = create(r.type, `${r.slug}-copy`, b.title, r.act, b, who, { audience: r.audience, market: r.market, expires_at: r.expires_at, code: r.code ? r.code + '-COPY' : null, listed: r.listed }); audit(who, 'cloned', d, `as ${c}`); return c; };
/* called every two seconds: what was due goes live, what has expired leaves */
export const tick = () => { const t = now(); let any = false;
  for (const r of q.all('SELECT id FROM doc WHERE publish_at IS NOT NULL AND publish_at <= ?', t)) { publish(r.id, null); any = true; }
  for (const r of q.all("SELECT id FROM doc WHERE status = 'live' AND expires_at IS NOT NULL AND expires_at <= ?", t)) { q.run("UPDATE doc SET status = 'retired' WHERE id = ?", r.id); audit(null, 'expired', r.id); any = true; }
  if (any) changed(); };
export { id };
