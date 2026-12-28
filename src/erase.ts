/* Forgetting a person. Who they are and everything they wrote goes; a row without a person stays, so the numbers of the past do not change.
   Every deletion is also written to a small list outside the database, with the reference only. An older copy that is brought back forgets the same people again. */
import { appendFileSync, existsSync, readFileSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { DATA } from './config.ts';
import { audit, now, q, setting, tx, type Who } from './db.ts';
import { queue } from './outbox.ts';
const LIST = join(DATA, 'erased.log');
export const gone = (e: any) => e?.email === '';
const clear = (e: any, crm: boolean, by: Who | null, why: string) => tx(() => {
  q.run("UPDATE enquiry SET name = '', email = '', message = '', market = '', timing = '', organisation = '', phone = '', callback = 0, marketing = 0 WHERE id = ?", e.id); q.run("UPDATE review SET reason = '', next_action = '' WHERE enquiry = ?", e.id); q.run("UPDATE person SET email = 'deleted:' || id, name = '' WHERE id = ? AND NOT EXISTS (SELECT 1 FROM enquiry WHERE person = person.id AND email != '')", e.person);
  /* a delivery that is still under way must not carry the person out after this */
  q.run("UPDATE job SET payload = '{}', hash = '', state = 'done', done_at = coalesce(done_at, ?) WHERE enquiry = ?", now(), e.id); if (crm) queue(e.id, 'erase', {}); audit(by, why, e.ref); });
/* the person asked: every enquiry they sent, here and in the CRM */
export const erase = (id: string, by: Who | null) => { const e = q.get('SELECT * FROM enquiry WHERE id = ?', id); if (!e || gone(e)) return 0; const all = e.person ? q.all("SELECT * FROM enquiry WHERE person = ? AND email != ''", e.person) : [e]; for (const x of all) { clear(x, true, by, 'deleted the person behind'); appendFileSync(LIST, `${now()} ${x.ref}\n`); } return all.length; };
/* the time the client chose has passed since the last thing that happened. The CRM keeps its own record under its own rules. 0 means: not decided */
export const keepFor = () => Number(setting('keepMonths', 0)) || 0;
let next = 0; export const expire = (force = false) => { const m = keepFor(), t = Date.now(); if (!m || !force && t < next) return 0; next = t + 36e5; const d = new Date(); d.setUTCMonth(d.getUTCMonth() - m); const old = q.all(`SELECT * FROM enquiry e WHERE email != '' AND max(e.at, coalesce(e.replied_at, ''), coalesce((SELECT at FROM review WHERE enquiry = e.id), ''), coalesce((SELECT max(at) FROM meeting WHERE enquiry = e.id), ''), coalesce((SELECT signed_at FROM engagement WHERE enquiry = e.id), '')) < ? AND NOT EXISTS (SELECT 1 FROM job WHERE enquiry = e.id AND state != 'done') LIMIT 200`, d.toISOString()); for (const e of old) { clear(e, false, null, 'deleted after the agreed time'); appendFileSync(LIST, `${now()} ${e.ref}\n`); } return old.length; };
/* after an older copy was put back */
export const again = () => { if (!existsSync(LIST)) return; for (const r of new Set(readFileSync(LIST, 'utf8').match(/XC-\w+/g) || [])) { const e = q.get("SELECT * FROM enquiry WHERE ref = ? AND email != ''", r); if (e) clear(e, false, null, 'deleted again after a restore'); } };
export const forgetList = () => { if (existsSync(LIST)) unlinkSync(LIST); }; // the demo starting over
