/* An enquiry from the site: checked, stored with its delivery job in one transaction, and only then acknowledged. */
import { q, tx, id, now, ref, audit, type Who } from './db.ts';
import { site, topicOf } from './gate.ts';
import { fault, langOn } from './settings.ts';
import { queue, tellCrm } from './outbox.ts';
import { LEGAL } from './seed/content.ts';

export const ROLES: Record<string, string> = { investor: 'An investor', rep: 'An authorised representative', company: 'A company seeking capital', other: 'Someone else' };
export type Result = { status: 200 | 400 | 409 | 503; error?: 'fields' | 'stale' | 'storage'; ref?: string; missing?: string[]; topics?: string[] };
const str = (v: any, n: number) => typeof v === 'string' ? v.replace(/\u0000/g, '').trim().slice(0, n) : '', on = (v: any) => v === true || v === 'on' || v === '1' || v === 'true';
/* the page sends a service, and a part where there are two. Here it becomes one activity, or null when that is not offered now */
export const actOf = (topic: string, part = ''): string | null => { if (/^S\d[AB]?$/.test(topic)) { const s = site(), exact = topic.length === 3 ? topic : topic + (part === 'A' || part === 'B' ? part : ''); return topicOf(exact, s) ? exact : exact.length === 2 ? s.topics.find(t => t.service === exact)?.act || null : null; } return null; };

export const receive = (b: any, at = now()): Result => {
  const f = { name: str(b.name, 120), email: str(b.email, 200), message: str(b.message, 4000), role: str(b.role, 20), topic: str(b.topic, 4), market: str(b.market, 120), timing: str(b.timing, 120), organisation: str(b.organisation, 160), phone: str(b.phone, 40), key: str(b.form_key, 80) }, act = f.topic ? actOf(f.topic, str(b.part, 1)) : '';
  if (act === null) return { status: 409, error: 'stale', topics: site().topics.map(t => t.act) }; // the activity left while the page was open
  if (b.probe) return { status: 200 };
  const missing = [!f.name && 'name', !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email) && 'email', f.message.length < 3 && 'message', !(f.role in ROLES) && 'role', f.key.length < 8 && 'form_key'].filter(Boolean) as string[]; if (missing.length) return { status: 400, error: 'fields', missing };
  const had = q.get('SELECT ref FROM enquiry WHERE form_key = ?', f.key); if (had) return { status: 200, ref: had.ref }; // the same form sent twice is one enquiry
  if (fault('storage')) return { status: 503, error: 'storage' };
  const analytics = on(b.analytics), marketing = on(b.marketing), e = id(), r = ref(), spam = !!str(b.website, 200), camp = analytics ? q.get("SELECT code FROM doc WHERE type = 'campaign' AND code = ?", str(b.campaign, 40))?.code || null : null, channel = analytics ? str(b.channel, 40).toLowerCase().replace(/[^a-z0-9-]/g, '') || (camp ? 'campaign' : 'direct') : null, lang = langOn(str(b.lang, 5)) ? str(b.lang, 5) : 'en', pipeline = f.role === 'company' || act?.startsWith('S5') ? 'capital' : 'investor', email = f.email.toLowerCase();
  try { tx(() => {
    let p = q.get('SELECT id FROM person WHERE email = ?', email)?.id; if (!p) q.run('INSERT INTO person (id, email, name) VALUES (?, ?, ?)', p = id(), email, f.name);
    q.run('INSERT INTO enquiry (id, ref, form_key, at, person, name, email, role, pipeline, topic, message, market, timing, organisation, phone, callback, lang, campaign, channel, analytics, marketing, notice, kind) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', e, r, f.key, at, p, f.name, f.email, f.role, pipeline, act || '', f.message, f.market, f.timing, f.organisation, f.phone, on(b.callback) ? 1 : 0, lang, camp, channel, analytics ? 1 : 0, marketing ? 1 : 0, LEGAL.notice, spam ? 'spam' : 'valid');
    for (const [purpose, yes] of [['analytics', analytics], ['marketing', marketing]] as const) q.run('INSERT INTO consent (subject, purpose, granted, notice, at) VALUES (?, ?, ?, ?, ?)', r, purpose, yes ? 1 : 0, LEGAL.notice, at);
    if (!spam) queue(e, 'create', { reference: r, name: f.name, email: f.email, role: ROLES[f.role], pipeline, topic: act || 'general', message: f.message, market: f.market, timing: f.timing, organisation: f.organisation, phone: f.phone, callback: on(b.callback), display_language: lang, campaign: camp, channel });
    if (analytics && !spam) q.run('INSERT OR IGNORE INTO event (at, name, enquiry, campaign, channel, service, lang) VALUES (?, ?, ?, ?, ?, ?, ?)', at, 'enquiry_submitted', e, camp, channel, act?.slice(0, 2) || null, lang);
  }); } catch (x) { console.error('An enquiry could not be stored:', (x as Error).message); return { status: 503, error: 'storage' }; }
  return { status: 200, ref: r };
};

/* ---- what the team does with it ---- */
export const enquiry = (e: string) => q.get('SELECT * FROM enquiry WHERE id = ?', e);
export const assign = (e: string, owner: string, backup: string, who: Who) => { q.run('UPDATE enquiry SET owner = ?, backup = ? WHERE id = ?', owner || null, backup || null, e); audit(who, 'set the owner', enquiry(e)!.ref, owner || 'nobody'); };
export const replied = (e: string, who: Who) => { q.run('UPDATE enquiry SET replied_at = coalesce(replied_at, ?) WHERE id = ?', now(), e); audit(who, 'recorded a human reply', enquiry(e)!.ref); };
export const mark = (e: string, kind: string, who: Who) => { if (!['valid', 'spam', 'test', 'retry'].includes(kind)) return; q.run('UPDATE enquiry SET kind = ? WHERE id = ?', kind, e); tellCrm(e); audit(who, `marked as ${kind}`, enquiry(e)!.ref); };
/* four checks by a person. Qualified means all four, and says why, what next and who */
export const review = (e: string, c: { who: boolean; decision: boolean; scope: boolean; channel: boolean; reason: string; next: string }, by: Who, at = now()) => { const ok = c.who && c.decision && c.scope && c.channel ? 1 : 0; q.run('INSERT INTO review VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(enquiry) DO UPDATE SET who = excluded.who, decision = excluded.decision, scope = excluded.scope, channel = excluded.channel, qualified = excluded.qualified, reason = excluded.reason, next_action = excluded.next_action, by = excluded.by, at = excluded.at', e, +c.who, +c.decision, +c.scope, +c.channel, ok, c.reason, c.next, by.name, at); tellCrm(e); audit(by, ok ? 'qualified' : 'reviewed, not qualified', enquiry(e)!.ref); return !!ok; };
export const addMeeting = (e: string, at: string, state: string, by: Who) => { const m = id(); q.run('INSERT INTO meeting VALUES (?, ?, ?, ?, ?, ?)', m, e, new Date(at).toISOString(), state, by.name, now()); tellCrm(e); audit(by, `meeting ${state}`, enquiry(e)!.ref); return m; };
export const setMeeting = (m: string, state: string, by: Who) => { const r = q.get('SELECT enquiry FROM meeting WHERE id = ?', m); if (!r || !['planned', 'held', 'cancelled', 'no-show'].includes(state)) return; q.run('UPDATE meeting SET state = ?, changed_at = ?, by = ? WHERE id = ?', state, now(), by.name, m); tellCrm(r.enquiry); audit(by, `meeting ${state}`, enquiry(r.enquiry)!.ref); };
export const sign = (e: string, at: string, by: Who) => { q.run('INSERT OR IGNORE INTO engagement VALUES (?, ?, ?)', e, new Date(at).toISOString(), by.name); tellCrm(e); audit(by, 'recorded a signed engagement', enquiry(e)!.ref); };
export const withdrawConsent = (r: string, purpose: 'analytics' | 'marketing', granted: boolean, by: Who | null = null) => { const e = q.get('SELECT id FROM enquiry WHERE ref = ?', r); if (!e) return false; tx(() => { q.run('INSERT INTO consent (subject, purpose, granted, notice, at) VALUES (?, ?, ?, ?, ?)', r, purpose, granted ? 1 : 0, LEGAL.notice, now()); q.run(`UPDATE enquiry SET ${purpose} = ?${purpose === 'analytics' && !granted ? ', campaign = NULL, channel = NULL' : ''} WHERE id = ?`, granted ? 1 : 0, e.id); if (purpose === 'analytics' && !granted) q.run('DELETE FROM event WHERE enquiry = ?', e.id); audit(by, `${purpose} ${granted ? 'allowed' : 'withdrawn'}`, r); }); return true; };
