/* Delivery to the CRM. The job is written in the same transaction as the enquiry, so neither exists without the other.
   A job that got no answer is never simply sent again: it first asks the CRM whether that key is already there. */
import { q, now, id, sha } from './db.ts';
import { blank, find, put, stage, CrmError } from './crm.ts';
type Step = { at: string; what: string; ok: boolean };
const note = (j: any, what: string, ok: boolean, set = '', ...a: any[]) => { const t: Step[] = JSON.parse(j.trail); t.push({ at: now(), what, ok }); j.trail = JSON.stringify(t.slice(-12)); q.run(`UPDATE job SET trail = ?${set} WHERE id = ?`, j.trail, ...a, j.id); };
export const keyOf = (enquiry: string) => `xcellent-web:${enquiry}`;
export const queue = (enquiry: string, type: 'create' | 'stage' | 'erase', body: any) => { const n = q.n('SELECT count(*) FROM job WHERE enquiry = ?', enquiry), key = keyOf(enquiry) + (type === 'create' ? '' : `#${n}`), payload = JSON.stringify({ type, ...body }); q.run("INSERT INTO job (id, enquiry, key, payload, hash, state, next_at, created_at) VALUES (?, ?, ?, ?, ?, 'waiting', 0, ?)", id(), enquiry, key, payload, sha(payload), now()); };
const wait = (n: number) => Math.min(300, [2, 4, 10, 30, 60, 120, 300][n] ?? 300) * 1000;

export const deliver = (jobId: string) => {
  const j: any = q.get('SELECT * FROM job WHERE id = ?', jobId); if (!j || j.state === 'done') return; const p = JSON.parse(j.payload), done = (what: string) => note(j, what, true, ", state = 'done', done_at = ?", now());
  try {
    if (p.type === 'erase') return done(blank(keyOf(j.enquiry)) ? 'Name, contact details and message deleted in the CRM' : 'Nothing about this person in the CRM');
    if (p.type === 'stage') { stage(keyOf(j.enquiry), p.stage); return done(`Stage in the CRM: ${p.stage.stage}`); }
    if (j.tries) { const had = find(j.key); note(j, had ? `Asked the CRM first: record ${had.number} is already there` : 'Asked the CRM first: nothing there yet', true); if (had) { if (had.hash !== j.hash) throw new CrmError('conflict', 'The CRM holds different content under this key.'); return done(`Matched record ${had.number}. Nothing was sent twice`); } }
    done(`Stored in the CRM as record ${put(j.key, j.payload, j.hash)}`);
  } catch (e: any) {
    if (e.kind === 'conflict') return note(j, e.message + ' Stopped for a person to look at.', false, ", state = 'conflict', tries = tries + 1");
    if (!(e instanceof CrmError)) throw e; note(j, e.message, false, ', tries = tries + 1, next_at = ?', Date.now() + wait(j.tries));
  }
};
/* in order for each enquiry: a stage never overtakes the record it belongs to */
export const work = () => { for (const j of q.all("SELECT id, enquiry, rowid r FROM job WHERE state = 'waiting' AND next_at <= ? ORDER BY rowid LIMIT 40", Date.now())) if (!q.get("SELECT 1 FROM job WHERE enquiry = ? AND state != 'done' AND rowid < ?", j.enquiry, j.r)) deliver(j.id); };
export const replay = (enquiry: string) => { const j = q.get('SELECT * FROM job WHERE key = ?', keyOf(enquiry)); if (!j) return; q.run("UPDATE job SET state = 'waiting', tries = max(tries, 1), next_at = 0, done_at = NULL WHERE id = ?", j.id); note(q.get('SELECT * FROM job WHERE id = ?', j.id), 'Sent again on purpose', true); deliver(j.id); };
/* what the CRM should show for an enquiry: worked out from the facts every time, never counted up */
export const stageOf = (e: string) => { const r = q.get('SELECT kind FROM enquiry WHERE id = ?', e)!, held = q.get("SELECT min(at) at FROM meeting WHERE enquiry = ? AND state = 'held'", e)!.at, sign = q.get('SELECT signed_at FROM engagement WHERE enquiry = ?', e)?.signed_at || null, ok = q.get('SELECT qualified FROM review WHERE enquiry = ?', e)?.qualified; return { stage: r.kind !== 'valid' ? 'Excluded' : sign ? 'Signed' : held ? 'Meeting held' : ok ? 'Qualified' : ok === 0 ? 'Not qualified' : 'New', meeting: held, signed: sign }; };
export const tellCrm = (e: string) => queue(e, 'stage', { stage: stageOf(e) });
