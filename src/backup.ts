/* Copies, a proof that a copy opens, and the way back. */
import { DatabaseSync } from 'node:sqlite';
import { copyFileSync, existsSync, mkdirSync, readdirSync, statSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { BACKUP_COPY, DATA } from './config.ts';
import { db, q, audit, forget, now, type Who } from './db.ts';
import { changed, site } from './gate.ts';
const DIR = join(DATA, 'backups'), NAME = /^site-[\dTZ-]+\.db$/, COUNT = ['doc', 'revision', 'enquiry', 'job', 'review', 'meeting', 'consent', 'audit'];
export const list = () => existsSync(DIR) ? readdirSync(DIR).filter(f => NAME.test(f)).sort().reverse().map(f => ({ name: f, size: statSync(join(DIR, f)).size, at: statSync(join(DIR, f)).mtime.toISOString() })) : [];
export const make = (who: Who | null) => { mkdirSync(DIR, { recursive: true }); const f = `site-${now().replace(/[:.]/g, '-')}.db`; db.prepare('VACUUM INTO ?').run(join(DIR, f)); if (BACKUP_COPY) try { mkdirSync(BACKUP_COPY, { recursive: true }); copyFileSync(join(DIR, f), join(BACKUP_COPY, f)); } catch (e) { console.error('The second copy could not be written:', (e as Error).message); audit(who, 'could not write the second copy', f); } for (const b of list()) if (Date.now() - +new Date(b.at) > 30 * 864e5) unlinkSync(join(DIR, b.name)); audit(who, 'made a backup', f); return f; };
const path = (f: string) => { if (!NAME.test(f) || !existsSync(join(DIR, f))) throw new Error('No such backup.'); return join(DIR, f); };
export const verify = (f: string) => { const t0 = performance.now(), b = new DatabaseSync(path(f), { readOnly: true }); try { const ok = Object.values(b.prepare('PRAGMA integrity_check').get()!)[0] === 'ok'; return { ok, ms: Math.round(performance.now() - t0), rows: COUNT.map(t => ({ table: t, copy: Number(b.prepare(`SELECT count(*) n FROM ${t}`).get()!.n), live: q.n(`SELECT count(*) FROM ${t}`) })) }; } finally { b.close(); } };
/* Pages and articles go back to the copy, and what has been withdrawn since then stays withdrawn.
   Enquiries, consent, meetings, people and settings are only completed from the copy: a newer enquiry is never lost and a removed person never returns. */
const BACK = ['activity', 'doc', 'revision', 'translation'];
export const restore = (f: string, who: Who) => {
  const p = path(f), off = q.all('SELECT * FROM activity WHERE live = 0'), down = q.all("SELECT id, status FROM doc WHERE status IN ('paused', 'withdrawn', 'retired')"); make(who); forget();
  db.exec('PRAGMA foreign_keys = OFF'); db.prepare('ATTACH ? AS old').run(p); db.exec('BEGIN IMMEDIATE');
  try { for (const { name } of db.prepare("SELECT name FROM old.sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'").all() as any[]) { if (['session', 'audit', 'setting'].includes(name)) continue; db.exec(BACK.includes(name) ? `DELETE FROM main.${name}; INSERT INTO main.${name} SELECT * FROM old.${name};` : `INSERT OR IGNORE INTO main.${name} SELECT * FROM old.${name};`); } db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); throw e; } finally { db.exec('DETACH old'); db.exec('PRAGMA foreign_keys = ON'); }
  for (const a of off) q.run('UPDATE activity SET live = 0, changed_at = ?, changed_by = ? WHERE id = ?', a.changed_at, a.changed_by, a.id); for (const d of down) q.run('UPDATE doc SET status = ? WHERE id = ?', d.status, d.id);
  changed(); audit(who, 'restored a backup', f); return { kept: [...off.map(a => a.id), ...down.map(d => d.id)] };
};
/* published content for other systems. Stable ids, no drafts, nothing about visitors */
export const contentExport = (base: string) => { const s = site(), acts = q.all('SELECT * FROM activity ORDER BY id'), gone = q.all("SELECT id, type, slug, title, status, updated_at FROM doc WHERE status IN ('withdrawn', 'retired', 'paused') AND live_rev IS NOT NULL");
  return { version: s.version, generated: now(), site: base, activities: acts.map(a => ({ id: a.id, service: a.service, status: a.live ? 'offered' : 'withdrawn', changed: a.changed_at })),
    items: [...s.services.map(v => ({ id: v.id, type: 'service', url: `${base}/en/services/${v.slug}/`, language: 'en', title: v.name, topics: v.on, revision: v.rev, modified: v.modified, status: 'published', text: { headline: v.headline, lead: v.lead, client: v.client, inputs: v.inputs, steps: v.steps, limits: v.limits } })),
      ...s.articles.filter(a => a.listed).map(a => ({ id: a.doc, type: 'article', url: `${base}/en/insights/${a.slug}/`, language: 'en', title: a.title, topics: [a.act], revision: a.rev, modified: a.modified, status: 'published', author: a.author, reviewer: a.reviewer, reviewed: a.reviewed, text: { summary: a.summary, sections: a.sections }, evidence: a.evidence })),
      ...s.answers.map(a => ({ id: `answer:${a.id}`, type: 'answer', url: `${base}/en/approach/#q-${a.id}`, language: 'en', title: a.q, topics: a.act ? [a.act] : [], revision: s.answersRev, status: 'published', text: a.a }))],
    withdrawn: [...acts.filter(a => !a.live).map(a => ({ id: a.id, type: 'activity', status: 'withdrawn', changed: a.changed_at })), ...gone.map(d => ({ id: d.id, type: d.type, url: `${base}/en/${d.type === 'article' ? 'insights' : d.type === 'campaign' ? 'campaigns' : 'services'}/${d.slug}/`, status: d.status, changed: d.updated_at }))] }; };
