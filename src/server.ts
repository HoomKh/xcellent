import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { readFileSync, statSync } from 'node:fs';
import { join, normalize } from 'node:path';
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';
import { GATE, HOST, PORT, ROOT, SITE_URL, unfit } from './config.ts';
import { addressOf, calm as clear, daily, demoDoor, equal, isInside, knock, limit as count, pass, passOk, secure, sweep } from './guard.ts';
import { Bad } from './bad.ts';
import { db, crmDb, q, now, setting } from './db.ts';
import { site, etag, onChange } from './gate.ts';
import { tick } from './content.ts';
import { langOn, search } from './settings.ts';
import { translate } from './translate.ts';
import { receive, withdrawConsent } from './enquiry.ts';
import { work } from './outbox.ts';
import { sendAlerts } from './hours.ts';
import { expire } from './erase.ts';
import { contentExport, list as backups, make as backup } from './backup.ts';
import { answer, forgetOld } from './guide/pipeline.ts';
import { index } from './guide/index.ts';
import { hear, say } from './guide/voice.ts';
import { can } from './settings.ts';
import { page, sitemap, robots, contactPage } from './render/public.ts';
import { policy } from './render/policy.ts';
import { BUILD, stamp, style } from './render/assets.ts';
import { feed, llms, manifest, securityTxt, SPECULATE } from './render/seo.ts';
import { gatePage } from './render/gate.ts';
import { follow, remember } from './search.ts';
import { staff } from './staff/routes.ts';
import { start } from './seed/load.ts';

/* ---- small tools ---- */
export type Req = IncomingMessage & { url: string; ip: string; cookies: Record<string, string>; q: URLSearchParams; path: string };
export type Res = ServerResponse;
const csp = () => policy({ style: style().hash, secure });
const HEAD = (): Record<string, string> => ({ 'content-security-policy': csp(), 'x-content-type-options': 'nosniff', 'referrer-policy': 'strict-origin-when-cross-origin', 'permissions-policy': 'camera=(), geolocation=(), microphone=(self), payment=(), usb=(), browsing-topics=()', 'cross-origin-opener-policy': 'same-origin', 'cross-origin-resource-policy': 'same-origin', 'origin-agent-cluster': '?1', 'x-permitted-cross-domain-policies': 'none', 'x-frame-options': 'SAMEORIGIN', ...(secure ? { 'strict-transport-security': 'max-age=31536000' } : {}), ...(GATE ? { 'x-robots-tag': 'noindex, nofollow' } : {}) });
const packed = new Map<string, Buffer>(); onChange(() => packed.clear());
export const send = (rq: IncomingMessage, rs: Res, status: number, body: string | Buffer, type = 'text/html; charset=utf-8', extra: Record<string, string> = {}, keep = '') => {
  const h: Record<string, string> = { ...HEAD(), 'content-type': type, 'cache-control': 'no-store', ...extra }; let out = typeof body === 'string' ? Buffer.from(body) : body;
  if (out.length > 1000 && /text|json|javascript|xml|svg/.test(type)) { h.vary = 'accept-encoding'; const br = /\bbr\b/.test(String(rq.headers['accept-encoding'])), gz = /gzip/.test(String(rq.headers['accept-encoding'])); if (br || gz) { const k = keep && keep + (br ? 'b' : 'g'), had = k && packed.get(k); const z = had || (br ? brotliCompressSync(out, { params: { [constants.BROTLI_PARAM_QUALITY]: keep ? 11 : 4, [constants.BROTLI_PARAM_SIZE_HINT]: out.length } }) : gzipSync(out)); if (k && !had) { if (packed.size > 400) packed.clear(); packed.set(k, z); } out = z; h['content-encoding'] = br ? 'br' : 'gzip'; } }
  h['content-length'] = String(out.length); rs.writeHead(status, h); rs.end(rq.method === 'HEAD' ? undefined : out); };
export const json = (rq: IncomingMessage, rs: Res, status: number, v: unknown, extra = {}) => send(rq, rs, status, JSON.stringify(v), 'application/json; charset=utf-8', extra);
export const go = (rs: Res, to: string, extra: Record<string, string | string[]> = {}, status = 303) => { rs.writeHead(status, { ...HEAD(), location: to, 'cache-control': 'no-store', ...extra }); rs.end(); };
export { Bad };
export const body = (rq: IncomingMessage, max = 64e3) => new Promise<string>((yes, no) => { const parts: Buffer[] = []; let n = 0; rq.on('data', (c: Buffer) => { n += c.length; if (n > max) { no(new Bad(413, 'Too large')); rq.pause(); } else parts.push(c); }); rq.on('end', () => yes(Buffer.concat(parts).toString('utf8'))); rq.on('error', no); });
const parse = async (rq: IncomingMessage, max?: number) => { const t = await body(rq, max); if (String(rq.headers['content-type']).startsWith('application/json')) { try { const v = JSON.parse(t || '{}'); if (v && typeof v === 'object') return v; } catch {} throw new Bad(400, 'That is not valid JSON'); } return Object.fromEntries(new URLSearchParams(t)); };
/* requests per visitor and minute: see guard.ts. The site's own checks are not counted */
const limit = (rq: Req, what: string, max: number, all?: number) => { if (!isInside(rq)) count(rq.ip, what, max, all); };
export const calm = clear; // for tests
/* a form or script on another site cannot act here */
export const sameSite = (rq: IncomingMessage) => { const o = rq.headers.origin; if (o) { try { if (new URL(o).host !== rq.headers.host) throw 0; } catch { throw new Bad(403, 'This request came from another site.'); } } else if (rq.headers['sec-fetch-site'] && !['same-origin', 'none'].includes(String(rq.headers['sec-fetch-site']))) throw new Bad(403, 'This request came from another site.'); };

/* ---- files ---- */
const MIME: Record<string, string> = { js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', jpg: 'image/jpeg', png: 'image/png', svg: 'image/svg+xml', avif: 'image/avif', ico: 'image/x-icon', woff2: 'font/woff2', txt: 'text/plain; charset=utf-8' };
const file = (rq: Req, rs: Res, path = rq.path) => { let f = ''; try { f = normalize(join(ROOT, 'public', decodeURIComponent(path))); } catch { throw new Bad(404, 'Not found'); } if (!f.startsWith(join(ROOT, 'public') + '/')) throw new Bad(404, 'Not found'); let st; try { st = statSync(f); if (!st.isFile()) throw 0; } catch { throw new Bad(404, 'Not found'); }
  const tag = `"${st.size.toString(36)}-${Math.round(st.mtimeMs).toString(36)}"`, mark = rq.q.get('v'), cache = mark && mark === stamp(f.slice(join(ROOT, 'public/a').length + 1)) || f.endsWith('.woff2') ? 'public, max-age=31536000, immutable' : /\/(icons|share)\//.test(f) ? 'public, max-age=86400' : 'no-cache', far: Record<string, string> = f.includes('/share/') || f.includes('/icons/') ? { 'cross-origin-resource-policy': 'cross-origin' } : {}; // a year only for the file this address was made for
  if (rq.headers['if-none-match'] === tag) { rs.writeHead(304, { etag: tag, 'cache-control': cache }); return rs.end(); }
  send(rq, rs, 200, readFileSync(f), MIME[f.split('.').pop()!] || 'application/octet-stream', { etag: tag, 'cache-control': cache, ...far }, f + tag); };

/* ---- public API ---- */
const api = async (rq: Req, rs: Res) => { const p = rq.path, get = rq.method === 'GET' || rq.method === 'HEAD';
  if (get && p === '/api/content') { const tag = etag(site(), 'content'); if (rq.headers['if-none-match'] === tag) { rs.writeHead(304, { etag: tag }); return rs.end(); } return json(rq, rs, 200, contentExport(SITE_URL), { etag: tag, 'cache-control': 'no-cache', 'access-control-allow-origin': '*', 'cross-origin-resource-policy': 'cross-origin' }); }
  if (get && p === '/api/state') return json(rq, rs, 200, { version: site().version, topics: site().services.map(s => ({ id: s.id, k: s.k, on: s.on })) });
  if (get && p === '/api/guide/index') { const ix = index(); return json(rq, rs, 200, { version: ix.version, entries: ix.entries.map(e => ({ id: e.id, activity: e.act || null, source: e.url, revision: e.rev, reviewed: e.reviewed, text: e.text })) }); }
  if (get && p === '/api/guide/say') { limit(rq, 'say', 40); const b = await say(String(rq.q.get('id') || '')); return b ? send(rq, rs, 200, b, 'audio/wav', { 'cache-control': 'no-cache' }) : json(rq, rs, 404, { error: 'speech' }); }
  if (rq.method !== 'POST') throw new Bad(404, 'Not found'); sameSite(rq);
  if (p === '/api/translate') { limit(rq, 'tr', 60); const b = await parse(rq), l = String(b.lang || ''); if (!langOn(l)) throw new Bad(400, 'That language is not available'); let ids: string[];
    if (Array.isArray(b.ids)) ids = b.ids.slice(0, 80).map(String); else { const r = page(String(b.path || '')); if (r.status !== 200 && !b.any) throw new Bad(r.status, 'That page is not public'); ids = r.ids; } return json(rq, rs, 200, await translate(l, ids)); }
  if (p === '/api/guide') { const pic = Number(rq.headers['content-length'] || 0) > 2e4; limit(rq, pic ? 'pic' : 'ask', pic ? 8 : 30, pic ? 60 : 600); const b = await parse(rq, 3e6), picture = typeof b.picture === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(b.picture) ? b.picture : undefined;
    const r = await answer({ sid: b.sid, text: typeof b.text === 'string' ? b.text : '', choice: typeof b.choice === 'string' ? b.choice : undefined, picture, lang: typeof b.lang === 'string' ? b.lang : 'en', voice: !!b.voice }); return json(rq, rs, 200, r.reply); }
  if (p === '/api/guide/voice') { limit(rq, 'voice', 10, 60); const b = await parse(rq, 3e6); if (!can().voice) return json(rq, rs, 503, { error: 'off' }); if (typeof b.audio !== 'string' || !/^[A-Za-z0-9+/=]{1000,}$/.test(b.audio)) throw new Bad(400, 'No recording'); try { return json(rq, rs, 200, await hear(b.audio)); } catch { return json(rq, rs, 502, { error: 'voice' }); } }
  if (p === '/api/enquiry') { limit(rq, 'enq', 20, 200); const r = receive(await parse(rq)); return json(rq, rs, r.status, r); }
  if (p === '/api/consent') { limit(rq, 'con', 20); const b = await parse(rq), pu = b.purpose === 'marketing' ? 'marketing' : 'analytics', yes = b.granted === true, subject = String(b.subject || '').slice(0, 40); if (/^XC-/.test(subject)) { if (yes) throw new Bad(400, 'Consent can be withdrawn here, not given'); return json(rq, rs, 200, { ok: withdrawConsent(subject, pu, false) }); } if (!/^[\w-]{8,40}$/.test(subject)) throw new Bad(400, 'No subject'); daily('con', 2e4); q.run('INSERT INTO consent (subject, purpose, granted, notice, at) VALUES (?, ?, ?, ?, ?)', 'browser:' + subject, pu, yes ? 1 : 0, String(b.notice || '').slice(0, 10), now()); return json(rq, rs, 200, { ok: true }); }
  if (p === '/api/event') { limit(rq, 'ev', 60); const b = await parse(rq); if (b.consent !== true || !['page_view', 'campaign_visit', 'enquiry_started'].includes(b.name)) return json(rq, rs, 200, { ok: false }); daily('ev', 1e5); q.run('INSERT INTO event (at, name, campaign, channel, service, lang) VALUES (?, ?, ?, ?, ?, ?)', now(), b.name, String(b.campaign || '').slice(0, 40) || null, String(b.channel || '').slice(0, 40) || null, String(b.service || '').slice(0, 2) || null, String(b.lang || 'en').slice(0, 5)); return json(rq, rs, 200, { ok: true }); }
  throw new Bad(404, 'Not found'); };

/* ---- the door ---- */
const ICONS: Record<string, string> = { '/favicon.ico': '/a/icons/favicon.ico', '/apple-touch-icon.png': '/a/icons/apple-touch-icon.png', '/apple-touch-icon-precomposed.png': '/a/icons/apple-touch-icon.png' };
const healthy = (rq: Req, rs: Res) => { let ok = false; try { ok = q.get('SELECT 1 x')?.x === 1 && site().routes.size > 0; } catch {} return json(rq, rs, ok ? 200 : 503, { ok, build: BUILD }); };
/* the preview password. Its own small page, slowed down like a sign-in */
const preview = async (rq: Req, rs: Res) => { const to = /^\/(en|staff)\/[\w/#?=&-]*$/.test(rq.q.get('to') || '') ? rq.q.get('to')! : '/en/';
  if (rq.path === '/preview/' && rq.method === 'POST') { sameSite(rq); knock(rq.ip, ''); const b = await parse(rq, 4e3); if (equal(String(b.pass || ''), GATE)) return go(rs, to, { 'set-cookie': `xp=${pass()}; Path=/; HttpOnly; SameSite=Lax; Max-Age=1209600${secure ? '; Secure' : ''}` }); return send(rq, rs, 401, gatePage(to, true)); }
  if (rq.path.startsWith('/api/')) throw new Bad(401, 'This is a private preview.'); if (rq.method !== 'GET' && rq.method !== 'HEAD') throw new Bad(401, 'This is a private preview.');
  return send(rq, rs, 401, gatePage(/^\/(en|staff)\//.test(rq.path) ? rq.path : '/en/', false)); };
const text = (rq: Req, rs: Res, v: string, type = 'text/plain; charset=utf-8') => send(rq, rs, 200, v, type, { 'cache-control': 'no-cache' });
const handle = async (rq: Req, rs: Res) => { const p = rq.path; let known = false;
  if (p === '/health') return healthy(rq, rs);
  if (GATE) { known = passOk(rq.cookies.xp) || isInside(rq); if (p === '/robots.txt') return text(rq, rs, 'User-agent: *\nDisallow: /\n'); if (!known && !ICONS[p] && !/^\/a\/(tokens\.css|staff\.css|fonts\/|icons\/)/.test(p)) return preview(rq, rs); }
  if (p.startsWith('/a/')) return file(rq, rs); if (ICONS[p]) return file(rq, rs, ICONS[p]); if (p.startsWith('/api/')) return api(rq, rs); if (p === '/staff' || p.startsWith('/staff/')) return staff(rq, rs, demoDoor(rq, known));
  if (p === '/' || p === '/preview/') return go(rs, '/en/'); if (p === '/robots.txt') return text(rq, rs, robots()); if (p === '/sitemap.xml') return text(rq, rs, sitemap(), 'application/xml; charset=utf-8'); if (p === '/en/insights/feed.xml') return text(rq, rs, feed(site()), 'application/atom+xml; charset=utf-8'); if (p === '/llms.txt') return text(rq, rs, llms(site()));
  if (p === '/site.webmanifest') return text(rq, rs, manifest(), 'application/manifest+json'); if (p === '/.well-known/security.txt' || p === '/security.txt') return text(rq, rs, securityTxt()); if (p === '/speculation.json') return text(rq, rs, SPECULATE, 'application/speculationrules+json'); { const k = search().key; if (k && p === `/${k}.txt`) return text(rq, rs, k); }
  if (rq.method === 'POST' && p === '/en/contact/') { sameSite(rq); limit(rq, 'enq', 20, 200); const b = await parse(rq), r = receive({ ...b, form_key: b.form_key || 'plain-' + crypto.randomUUID() }), s = site(), t = (k: string) => s.seg.get(`ui.${k}`)!.text; return send(rq, rs, r.status, contactPage(r.ref ? { done: `${t('done').replace('{r}', r.ref)} ${t('done2')}` } : { error: t(r.error === 'stale' ? 'stale' : r.error === 'storage' ? 'fail' : 'miss') })); }
  if (rq.method !== 'GET' && rq.method !== 'HEAD') throw new Bad(405, 'Not allowed');
  if (!p.endsWith('/') && !/\.\w+$/.test(p) && site().routes.has(p + '/')) return go(rs, p + '/' + (rq.q.size ? '?' + rq.q : ''), {}, 301);
  if (!site().routes.has(p)) { const to = follow(p); if (to) return go(rs, to + (rq.q.size ? '?' + rq.q : ''), {}, 301); }
  const o = page(p.endsWith('/') || /\.\w+$/.test(p) ? p : p + '/'), tag = etag(site(), p + JSON.stringify(can()) + setting('langsAt', 0) + BUILD); if (o.status === 200 && rq.headers['if-none-match'] === tag) { rs.writeHead(304, { etag: tag, 'cache-control': 'no-cache' }); return rs.end(); }
  send(rq, rs, o.status, o.html, undefined, { 'cache-control': 'no-cache', ...(o.status === 200 ? { etag: tag, 'speculation-rules': '"/speculation.json"' } : {}) }, o.status === 200 ? p + tag : ''); };
export const app = createServer(async (rq0, rs) => { const rq = rq0 as Req; try { let u: URL; try { u = new URL(rq.url, 'http://x'); } catch { rq.url = '/'; throw new Bad(400, 'That address cannot be read.'); } rq.path = u.pathname; rq.q = u.searchParams; rq.ip = addressOf(rq); rq.cookies = Object.fromEntries((rq.headers.cookie || '').split(/;\s*/).filter(Boolean).map(c => { const i = c.indexOf('='); return [c.slice(0, i), c.slice(i + 1)]; })); await handle(rq, rs); }
  catch (e: any) { const st = e instanceof Bad ? e.status : 500; if (st === 500) console.error(e); if (rs.headersSent) return rs.end(); if (st === 413) rs.setHeader('connection', 'close'); /^\/api\//.test(rq.url) ? json(rq, rs, st, { error: st === 500 ? 'Something went wrong' : e.message }) : send(rq, rs, st, st === 500 ? 'Something went wrong' : e.message, 'text/plain; charset=utf-8'); } });

/* nobody may hold a connection open by sending slowly. A recording on a weak phone line still fits */
app.headersTimeout = 15e3; app.requestTimeout = 6e4; app.keepAliveTimeout = 72e3; app.maxRequestsPerSocket = 2000; app.maxHeadersCount = 60;

/* ---- the clock: scheduled publishing, delivery, alerts, a daily copy. One that fails does not stop the others ---- */
let copyAgain = 0; const daily_ = () => { const t = Date.now(); if (process.env.XC_TEST || t < copyAgain || backups().some(b => t - +new Date(b.at) < 864e5)) return; copyAgain = t + 6e5; backup(null); };
export const beat = () => { for (const f of [remember, tick, work, sendAlerts, forgetOld, sweep, expire, daily_]) try { f(); } catch (e) { console.error(e); } };
const stop = () => { app.close(); app.closeIdleConnections(); setTimeout(() => { app.closeAllConnections(); for (const d of [db, crmDb]) try { d.exec('PRAGMA wal_checkpoint(TRUNCATE)'); d.close(); } catch {} process.exit(0); }, 400); };
if (process.argv[1] && import.meta.filename === process.argv[1]) {
  const no = unfit(); let words = 0; if (!no.length) try { words = start(); } catch (e) { no.push((e as Error).message); }
  if (no.length) { console.error(`\n  Xcellent did not start.\n\n${no.map(x => `  - ${x}`).join('\n')}\n`); process.exit(1); }
  beat(); setInterval(beat, 1000).unref(); process.on('SIGTERM', stop); process.on('SIGINT', stop);
  app.listen(PORT, HOST || undefined, () => { console.log(`\n  Xcellent is running.\n\n  Site    ${SITE_URL}/en/\n  Panel   ${SITE_URL}/staff/\n  Models  ${can().key ? 'OpenRouter key found' : 'no OpenRouter key yet: the guide answers from its built-in rules'}${GATE ? '\n  Private preview: a password stands in front of everything' : ''}\n${words ? '' : '  No seeded translations yet\n'}`); }); }
