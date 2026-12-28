/* Who is knocking, how often, and whether this door is open to them at all. */
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import { DEMO, GATE, INSIDE, LIVE_HOST, REAL_IP, SITE_URL, TRUST } from './config.ts';
import { setting, setSetting } from './db.ts';
import { Bad } from './bad.ts';

/* the visitor's address. Behind a proxy it is the entry that our own proxy added, counted from the right: what a visitor writes there himself is never read.
   Some hosts write it into a header of their own instead */
export const addressOf = (rq: IncomingMessage) => { const own = rq.socket.remoteAddress || ''; if (REAL_IP) return String(rq.headers[REAL_IP] || '').trim() || own; const far = TRUST ? String(rq.headers['x-forwarded-for'] || '').split(',').map(x => x.trim()).filter(Boolean) : []; return (TRUST ? far[Math.max(0, far.length - TRUST)] : '') || own; };
/* one household, one bucket: an IPv6 line is counted by its network, or it could change address with every request */
export const bucket = (ip: string) => { const v4 = ip.match(/(\d+\.\d+\.\d+\.\d+)$/); return v4 ? v4[1] : ip.includes(':') ? ip.split('%')[0].split(':').slice(0, 4).join(':') : ip; };

/* requests per visitor and minute, and per day for everybody together. Held in memory, written nowhere */
const seen = new Map<string, { n: number; until: number }>();
const count = (k: string, max: number, ms: number, m: string) => { const t = Date.now(); let r = seen.get(k); if (!r || r.until < t) { if (seen.size > 5e4) sweep(); seen.set(k, r = { n: 0, until: t + ms }); } if (++r.n > max) throw new Bad(429, m); };
export const limit = (ip: string, what: string, max: number, all = max * 40) => { count(`${what}|${bucket(ip)}`, max, 6e4, 'Too many requests. Please wait a minute.'); count(`${what}|*`, all, 6e4, 'The site is very busy. Please try again in a minute.'); };
export const daily = (what: string, max: number) => count(`${what}|day`, max, 864e5, 'The site is very busy. Please try again later.');
export const sweep = () => { const t = Date.now(); for (const [k, v] of seen) if (v.until < t) seen.delete(k); if (seen.size > 5e4) seen.clear(); };
export const calm = () => { seen.clear(); tries.clear(); }; // for tests

/* sign-in: ten tries per address, twenty wrong ones per account, in fifteen minutes. The address limit comes first, so one person cannot lock a colleague out alone */
const tries = new Map<string, number[]>(), QUARTER = 9e5;
const many = (k: string, max: number, add: boolean) => { const t = Date.now(), l = (tries.get(k) || []).filter(x => x > t - QUARTER); if (l.length >= max) throw new Bad(429, 'Too many attempts. Please wait fifteen minutes.'); if (add) l.push(t); if (l.length) tries.set(k, l); else tries.delete(k); if (tries.size > 2e4) tries.clear(); };
export const knock = (ip: string, account: string) => { many('ip|' + bucket(ip), 10, true); many('all', 300, true); if (account) many('who|' + account.toLowerCase().slice(0, 200), 20, false); };
export const wrong = (account: string) => { if (account) many('who|' + account.toLowerCase().slice(0, 200), 1e9, true); };

/* ---- a private preview: one shared password in front of everything, so a demo can be on the internet without being public ---- */
const secret = () => { let s = setting<string>('gateSecret'); if (!s) setSetting('gateSecret', s = randomBytes(32).toString('hex')); return s!; };
const sign = (until: number) => `${until}.${createHmac('sha256', secret() + GATE).update(`preview ${until}`).digest('base64url')}`;
export const equal = (a: string, b: string) => { const x = createHmac('sha256', 'xc').update(a).digest(), y = createHmac('sha256', 'xc').update(b).digest(); return timingSafeEqual(x, y); };
export const pass = () => sign(Date.now() + 14 * 864e5), passOk = (c = '') => { const until = Number(c.split('.')[0]); return until > Date.now() && until < Date.now() + 15 * 864e5 && equal(c, sign(until)); };
export const isInside = (rq: IncomingMessage) => equal(String(rq.headers['x-inside'] || ''), INSIDE);
/* one click signs in as any role. Only for the person at this computer, or for a visitor who already gave the preview password */
const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/, VIA = ['x-forwarded-for', 'x-forwarded-host', 'forwarded', 'x-real-ip', 'via', 'cf-connecting-ip', 'fly-client-ip', 'true-client-ip'];
export const demoDoor = (rq: IncomingMessage, preview: boolean) => { if (!DEMO) return false; if (GATE) return preview; if (process.env.NODE_ENV === 'production' || LIVE_HOST) return false; const host = String(rq.headers.host || '').replace(/:\d+$/, ''); return LOCAL.test(host) && /^(::1|127\.|::ffff:127\.)/.test(rq.socket.remoteAddress || '') && !VIA.some(h => rq.headers[h]); };
export const secure = SITE_URL.startsWith('https:');
