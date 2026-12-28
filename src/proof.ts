/* After something is withdrawn, look for it the way a visitor would: over HTTP, in every place it could still be. */
import { q, now, type Who } from './db.ts';
import { INSIDE, PORT } from './config.ts';
import type { Snap } from './gate.ts';
type Job = { target: string; doc?: string; act?: string; who: Who; before: Snap; after: Snap };
const get = async (path: string, init: RequestInit = {}) => { try { const r = await fetch(`http://127.0.0.1:${PORT}${path}`, { redirect: 'manual', ...init, headers: { 'x-inside': INSIDE, ...init.headers } }); return { status: r.status, text: await r.text() }; } catch { return { status: 0, text: '' }; } };

export const recordWithdrawal = (j: Job) => {
  const t0 = performance.now(), row = q.run('INSERT INTO withdrawal (at, target, by, version, checks) VALUES (?, ?, ?, ?, ?)', now(), j.target, j.who.name, j.after.version, '[]').lastInsertRowid;
  // what a visitor can no longer be shown: the pieces of text that were public a moment ago and are not now
  const lost = [...j.before.seg.values()].filter(s => !j.after.seg.has(s.id) || j.after.seg.get(s.id)!.text !== s.text).map(s => s.text).filter(t => t.length > 24 && ![...j.after.seg.values()].some(s => s.text.includes(t)));
  const routes = [...j.before.routes.values()].filter(r => !j.after.routes.has(r.path)), acts = [...j.before.acts].filter(a => !j.after.acts.has(a));
  const found = (text: string) => lost.find(t => text.includes(t.replace(/&/g, '&amp;')) || text.includes(t)), done: { name: string; ok: boolean; ms: number; note: string }[] = [];
  const check = async (name: string, f: () => Promise<[boolean, string]>) => { const [ok, note] = await f(); done.push({ name, ok, ms: Math.round(performance.now() - t0), note }); q.run('UPDATE withdrawal SET checks = ? WHERE id = ?', JSON.stringify(done), row); };
  setTimeout(async () => {
    const page = async (p: string): Promise<[boolean, string]> => { const r = await get(p), f = found(r.text); return [r.status > 0 && !f, f ? `still shows “${f.slice(0, 50)}”` : 'clear']; };
    if (routes.length) await check('Old address', async () => { const r = await get(routes[0].path); return [r.status === 410 || r.status === 404, `answers ${r.status}`]; });
    await check('Home and menu', () => page('/en/')); await check('Service index', () => page('/en/services/'));
    for (const a of acts) { const s = j.after.services.find(x => a.startsWith(x.id)); if (s) await check('Its service page', () => page(`/en/services/${s.slug}/`)); }
    await check('Sitemap', async () => { const r = await get('/sitemap.xml'), f = routes.find(x => r.text.includes(x.path)); return [r.status === 200 && !f, f ? `lists ${f.path}` : 'clear']; });
    await check('Feed and answer map', async () => { for (const p of ['/en/insights/feed.xml', '/llms.txt']) { const r = await get(p), f = found(r.text) || routes.find(x => r.text.includes(x.path))?.path; if (r.status !== 200 || f) return [false, `${p} still has it`]; } return [true, 'clear']; });
    await check('Content API', async () => { const r = await get('/api/content'), f = found(r.text); return [r.status === 200 && !f, f ? 'still there' : 'clear, listed as withdrawn']; });
    await check('Translations', async () => { const r = await get('/api/translate', { method: 'POST', headers: { 'content-type': 'application/json', origin: `http://127.0.0.1:${PORT}` }, body: JSON.stringify({ lang: 'fa', path: routes[0]?.path || '/en/' }) }); return [routes.length ? r.status !== 200 : r.status === 200, routes.length ? 'refused' : 'clear']; });
    await check('Guide', async () => { const r = await get('/api/guide/index'), f = found(r.text); return [r.status === 200 && !f, f ? 'still quoted' : 'not in the index']; });
    await check('Form', async () => { if (!acts.length) return [true, 'topic unchanged']; const r = await get('/api/enquiry', { method: 'POST', headers: { 'content-type': 'application/json', origin: `http://127.0.0.1:${PORT}` }, body: JSON.stringify({ probe: true, topic: acts[0], name: 'Probe', email: 'probe@example.com', message: 'Probe', form_key: 'probe-' + Date.now(), role: 'investor' }) }); return [r.status === 409, r.status === 409 ? 'stale submission refused' : `answered ${r.status}`]; });
  }, 5);
};
