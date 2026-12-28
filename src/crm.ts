/* A stand-in for the client's CRM. It behaves like a real one that is asked politely: one record per key, and it says so when the same key arrives with different content. */
import { crm, now } from './db.ts';
import { fault } from './settings.ts';
export class CrmError extends Error { kind: 'down' | 'timeout' | 'conflict'; constructor(kind: 'down' | 'timeout' | 'conflict', m: string) { super(m); this.kind = kind; } }
export const find = (key: string) => { if (fault('crmDown')) throw new CrmError('down', 'The CRM does not answer.'); return crm.get('SELECT * FROM record WHERE key = ?', key); };
export const put = (key: string, payload: string, hash: string): number => {
  if (fault('crmDown')) throw new CrmError('down', 'The CRM does not answer.');
  const had = crm.get('SELECT * FROM record WHERE key = ?', key); if (had) { if (had.hash !== hash) throw new CrmError('conflict', 'This key already holds different content.'); return had.number; }
  const n = 1000 + crm.n('SELECT count(*) FROM record') + 1; crm.run("INSERT INTO record (key, number, hash, payload, received_at, stage) VALUES (?, ?, ?, ?, ?, 'New')", key, n, hash, payload, now());
  if (fault('crmLose')) throw new CrmError('timeout', 'The record was written, but the answer got lost on the way back.'); return n;
};
export const stage = (key: string, s: { stage: string; meeting: string | null; signed: string | null }) => { if (fault('crmDown')) throw new CrmError('down', 'The CRM does not answer.'); const r = crm.run('UPDATE record SET stage = ?, meeting = ?, signed = ?, writes = writes + 1 WHERE key = ?', s.stage, s.meeting, s.signed, key); if (!r.changes) throw new CrmError('timeout', 'The CRM does not have this record yet.'); };
export const blank = (key: string) => { const r = find(key); if (!r) return false; const p = JSON.parse(r.payload); crm.run("UPDATE record SET payload = ?, hash = '', writes = writes + 1 WHERE key = ?", JSON.stringify({ reference: p.reference, topic: p.topic, pipeline: p.pipeline, deleted: now() }), key); return true; };
export const counts = () => ({ enquiries: crm.n("SELECT count(*) FROM record WHERE stage != 'Excluded'"), qualified: crm.n("SELECT count(*) FROM record WHERE stage IN ('Qualified', 'Meeting held', 'Signed')"), held: crm.n("SELECT count(*) FROM record WHERE meeting IS NOT NULL AND stage != 'Excluded'"), signed: crm.n("SELECT count(*) FROM record WHERE stage = 'Signed'") });
