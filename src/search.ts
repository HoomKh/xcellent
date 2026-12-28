/* What the site tells search engines beyond its pages: where an old address went, and, when the client switches it on, that a page changed or left. */
import { randomBytes } from 'node:crypto';
import { GATE, LIVE_HOST, SITE_URL } from './config.ts';
import { now, q, setSetting, setting } from './db.ts';
import { onChange, site, type Snap } from './gate.ts';
import { log } from './openrouter.ts';
import { search } from './settings.ts';

/* an old address, written one way: one slash at the start, one at the end unless it names a file */
export const clean = (p: string) => { const s = '/' + p.trim().replace(/^https?:\/\/[^/]+/i, '').replace(/[?#].*$/, '').replace(/^\/+|\/+$/g, '').replace(/\/{2,}/g, '/'); return s === '/' || /\.\w{2,5}$/.test(s) ? s : s + '/'; };
/* the gate decides here too: an old address never leads to something that is not public today */
export const follow = (path: string) => { let p = path; try { p = decodeURIComponent(path); } catch {} const r = q.get('SELECT to_path FROM redirect WHERE from_path = ?', clean(p)); if (!r || !site().routes.has(r.to_path)) return null; q.run('UPDATE redirect SET hits = hits + 1 WHERE from_path = ?', clean(p)); return r.to_path as string; };

/* IndexNow: Bing, Yandex and others hear about a new, changed or withdrawn page at once instead of finding out days later */
const BASE = process.env.INDEXNOW_BASE || 'https://api.indexnow.org/indexnow';
const picture = (s: Snap) => new Map([...s.routes.values()].filter(r => r.index).map(r => [r.path, `${r.rev} ${r.modified} ${r.title}`]));
let before: Map<string, string> | null = null, waiting = new Set<string>(), timer: NodeJS.Timeout | null = null;
export const remember = () => { before ??= picture(site()); };
export const keyFor = () => { const s = search(); if (!s.key) setSetting('search', { ...setting('search', {}), key: randomBytes(16).toString('hex') }); };
export const canAnnounce = () => LIVE_HOST && !GATE || !!process.env.INDEXNOW_BASE;
const tell = async () => { timer = null; const list = [...waiting].slice(0, 1000), s = search(); waiting = new Set(); if (!list.length || !s.announce || !s.key || !canAnnounce()) return; const t0 = performance.now(), what = list.join(' ').slice(0, 400);
  try { const r = await fetch(BASE, { method: 'POST', headers: { 'content-type': 'application/json; charset=utf-8' }, body: JSON.stringify({ host: new URL(SITE_URL).host, key: s.key, keyLocation: `${SITE_URL}/${s.key}.txt`, urlList: list.map(p => SITE_URL + p) }), signal: AbortSignal.timeout(8000) }); log('indexnow', `${list.length} addresses`, what, r.ok ? `answered ${r.status}` : `failed: ${r.status}`, performance.now() - t0); }
  catch (e: any) { log('indexnow', `${list.length} addresses`, what, `failed: ${e.message}`.slice(0, 120), performance.now() - t0); } };
onChange(s => { const next = picture(s), old = before; before = next; if (!old || !search().announce) return; const moved = [...new Set([...old.keys(), ...next.keys()])].filter(p => old.get(p) !== next.get(p)); if (moved.some(p => p.startsWith('/en/services/'))) moved.push('/en/', '/en/services/'); if (moved.some(p => p.startsWith('/en/insights/'))) moved.push('/en/insights/'); for (const p of moved) waiting.add(p); if (waiting.size && !timer) timer = setTimeout(tell, 3000).unref(); });
export const addRedirect = (from: string, to: string, by: string) => q.run('INSERT INTO redirect (from_path, to_path, at, by) VALUES (?, ?, ?, ?) ON CONFLICT(from_path) DO UPDATE SET to_path = excluded.to_path, at = excluded.at, by = excluded.by', from, to, now(), by);
