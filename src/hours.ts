/* Staffed time: only minutes inside the team's working hours count. */
import { q, now } from './db.ts';
import { hours } from './settings.ts';
export const staffed = (from: string | number, to: string | number = Date.now()) => {
  const h = hours(), off = h.offset * 36e5, a = +new Date(from) + off, b = +new Date(to) + off, day = 864e5; let sum = 0;
  for (let d = Math.floor(a / day) * day; d <= b; d += day) if (h.days.includes(new Date(d).getUTCDay())) sum += Math.max(0, Math.min(b, d + h.to * 36e5) - Math.max(a, d + h.from * 36e5));
  return Math.round(sum / 6e4);
};
export type Alert = { kind: 'delivery' | 'unassigned' | 'reply'; ref: string; enquiry: string; text: string; minutes: number };
/* what needs a person now. The words carry a reference and nothing about the visitor */
export const alerts = (): Alert[] => { const h = hours(), out: Alert[] = [];
  for (const j of q.all("SELECT j.*, e.ref, e.id eid FROM job j JOIN enquiry e ON e.id = j.enquiry WHERE j.state IN ('waiting', 'conflict') ORDER BY j.created_at")) { const m = Math.floor((Date.now() - +new Date(j.created_at)) / 6e4); if (j.state === 'conflict' || m >= 5) out.push({ kind: 'delivery', ref: j.ref, enquiry: j.eid, minutes: m, text: j.state === 'conflict' ? `${j.ref} has a different record in the CRM. A person has to compare them.` : `${j.ref} has not reached the CRM for ${m} minutes. Attempts continue.` }); }
  for (const e of q.all("SELECT id, ref, at, owner, replied_at FROM enquiry WHERE kind = 'valid' AND replied_at IS NULL AND email != '' ORDER BY at")) { const m = staffed(e.at); if (!e.owner && m >= h.assign) out.push({ kind: 'unassigned', ref: e.ref, enquiry: e.id, minutes: m, text: `${e.ref} has no owner after ${m} staffed minutes.` }); else if (m >= h.reply) out.push({ kind: 'reply', ref: e.ref, enquiry: e.id, minutes: m, text: `${e.ref} has had no human reply for ${m} staffed minutes.` }); }
  return out; };
/* each alert is sent once. In this build "sent" means listed under Today */
export const sendAlerts = () => { for (const a of alerts()) q.run('INSERT OR IGNORE INTO notice (key, at, text, enquiry) VALUES (?, ?, ?, ?)', `${a.kind}:${a.ref}`, now(), a.text, a.enquiry); };
