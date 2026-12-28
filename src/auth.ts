/* Who may do what in the panel. One list, checked on every request. */
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { DEMO } from './config.ts';
import { q, id, sha, audit, setting, setSetting, type Who } from './db.ts';
export type Right = 'see.content' | 'draft' | 'approve' | 'publish' | 'withdraw' | 'enquiries' | 'reports' | 'spend' | 'settings' | 'guide' | 'access' | 'recovery' | 'break';
export const ROLES: Record<string, { name: string; about: string; can: Right[] }> = {
  editor: { name: 'Editor', about: 'Writes, clones and sends for approval', can: ['see.content', 'draft'] },
  approver: { name: 'Approver', about: 'Approves what somebody else wrote', can: ['see.content', 'approve'] },
  publisher: { name: 'Publisher', about: 'Publishes, schedules, pauses and withdraws', can: ['see.content', 'publish', 'withdraw'] },
  reviewer: { name: 'Enquiry reviewer', about: 'Reads enquiries, qualifies them, records meetings', can: ['enquiries', 'reports'] },
  admin: { name: 'Administrator', about: 'People, languages, guide, recovery', can: ['see.content', 'draft', 'approve', 'publish', 'withdraw', 'enquiries', 'reports', 'spend', 'settings', 'guide', 'access', 'recovery', 'break'] },
  agency: { name: 'Agency', about: 'Drafts campaigns and sees totals. No names, no messages', can: ['see.content', 'draft', 'reports', 'spend'] },
  vendor: { name: 'Vendor support', about: 'Looks after the machinery. Never sees an enquiry', can: ['see.content', 'guide', 'recovery', 'break'] },
};
export const may = (w: Who | null | undefined, r: Right) => !!w && (r !== 'break' || DEMO) && !!ROLES[w.role]?.can.includes(r);
export const hashPass = (p: string) => { const s = randomBytes(16).toString('hex'); return `${s}:${scryptSync(p, s, 32).toString('hex')}`; };
const same = (p: string, h: string) => { const [s, k] = h.split(':'), a = scryptSync(p, s, 32), b = Buffer.from(k, 'hex'); return a.length === b.length && timingSafeEqual(a, b); }, DUMMY = hashPass('nobody');
/* a second step with any authenticator app (RFC 6238) */
const A32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export const newSecret = () => [...randomBytes(20)].map(b => A32[b % 32]).join('');
const code = (secret: string, step: number) => { let bits = ''; for (const c of secret) bits += A32.indexOf(c).toString(2).padStart(5, '0'); const key = Buffer.from((bits.match(/.{8}/g) || []).map(b => parseInt(b, 2))), m = Buffer.alloc(8); m.writeBigUInt64BE(BigInt(step)); const h = createHmac('sha1', key).update(m).digest(), o = h[19] & 15; return String((h.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, '0'); };
const stepOf = (secret: string, c: string, t = Date.now()) => [-1, 0, 1].map(d => Math.floor(t / 3e4) + d).find(s => code(secret, s) === c.replace(/\s/g, '')); export const codeOk = (secret: string, c: string) => stepOf(secret, c) !== undefined;
/* a code works once: somebody who looks over a shoulder cannot use it again */
const once = (s: any, c: string) => { const step = stepOf(s.totp, c), k = `otp:${s.id}`; if (step === undefined || step <= setting(k, 0)) return false; setSetting(k, step); return true; }; export const codeNow = (s: string) => code(s, Math.floor(Date.now() / 3e4));

/* the first time: the code proves that the app and the site agree */
export const enrol = (w: Who, s: string, c: string) => { const step = stepOf(s, c); if (step === undefined || w.second) return false; q.run('UPDATE staff SET totp = ? WHERE id = ? AND totp IS NULL', s, w.id); setSetting(`otp:${w.id}`, step); audit(w, 'switched on the second step'); return true; };

const HOURS = 8, open = (staff: string) => { const token = randomBytes(32).toString('base64url'); q.run('DELETE FROM session WHERE expires < ?', Date.now()); q.run('INSERT INTO session VALUES (?, ?, ?)', sha(token, 64), staff, Date.now() + HOURS * 36e5); return token; };
export const signIn = (email: string, pass: string, c = ''): { token: string } | { error: string } => { const s = q.get('SELECT * FROM staff WHERE email = ? AND active = 1', email.trim().toLowerCase()), ok = same(pass, s?.pass || DUMMY); if (!s || !ok) { audit(null, 'sign-in refused', 'staff'); return { error: 'That email and password do not match.' }; } if (s.totp && !once(s, c)) return { error: c ? 'That code is not right. Codes change every 30 seconds.' : 'Enter the six-digit code from your authenticator app.' }; audit(s as any, 'signed in'); return { token: open(s.id) }; };
export const demoIn = (staff: string) => { const s = q.get('SELECT * FROM staff WHERE id = ? AND active = 1', staff); if (!s) return null; audit(s as any, 'signed in (demo)'); return open(s.id); };
export const whoIs = (token?: string): Who | null => { if (!token) return null; const r = q.get('SELECT s.id, s.name, s.role, s.side, s.email, s.totp IS NOT NULL second FROM session x JOIN staff s ON s.id = x.staff WHERE x.id = ? AND x.expires > ? AND s.active = 1', sha(token, 64), Date.now()); return (r as Who) || null; };
export const signOut = (token?: string) => { if (token) q.run('DELETE FROM session WHERE id = ?', sha(token, 64)); };
export const setActive = (staff: string, on: boolean, by: Who) => { q.run('UPDATE staff SET active = ? WHERE id = ?', on ? 1 : 0, staff); if (!on) q.run('DELETE FROM session WHERE staff = ?', staff); audit(by, on ? 'gave access back to' : 'removed the access of', q.get('SELECT name FROM staff WHERE id = ?', staff)?.name); };
export const addStaff = (name: string, email: string, role: string, side: string, pass: string) => { const s = id(); q.run('INSERT INTO staff (id, name, email, role, side, pass) VALUES (?, ?, ?, ?, ?, ?)', s, name, email.toLowerCase(), role, side, hashPass(pass)); return s; };
/* a new password ends every other session of that person */
export const setPass = (staff: string, pass: string, keep?: string) => { q.run('UPDATE staff SET pass = ? WHERE id = ?', hashPass(pass), staff); q.run('DELETE FROM session WHERE staff = ? AND id != ?', staff, keep ? sha(keep, 64) : ''); };
export const passOf = (staff: string, pass: string) => { const s = q.get('SELECT pass FROM staff WHERE id = ?', staff); return !!s && same(pass, s.pass); };
