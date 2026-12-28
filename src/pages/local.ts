/* A copy of the site made of files, with no server behind it. What the server would answer is answered here, in the visitor's own browser, from the same rules
   and the same approved text. Nothing a visitor types leaves the page. */
import { compose, decide, settle, type View } from '../guide/reply.ts';
import type { State } from '../guide/rules.ts';

const D = JSON.parse(document.getElementById('x')!.textContent!), get = (f: string) => fetch(f).then(r => { if (!r.ok) throw new Error(f); return r.json(); });
const once = <T>(make: () => Promise<T>) => { let p: Promise<T> | null = null; return () => p ??= make().catch(e => { p = null; throw e; }); };
const view = once<View>(() => get(D.local.guide).then(b => ({ ix: { by: new Map(b.entries.map((e: any) => [e.id, e])) } as View['ix'], lines: b.lines, text: (id: string) => b.text[id], services: b.services, topics: b.topics })));
const words: Record<string, () => Promise<Record<string, string>>> = Object.fromEntries(Object.entries(D.local.words as Record<string, string>).map(([l, f]) => [l, once(() => get(f))]));
/* the thread of the conversation stays in this tab */
const KEY = 'xc-thread', read = (): State => { try { const t = JSON.parse(sessionStorage.getItem(KEY)!); if (t) return t; } catch {} return { asked: 0 }; }, keep = (t: State) => { try { sessionStorage.setItem(KEY, JSON.stringify(t)); } catch {} };

const guide = async (b: any) => { const v = await view(), t0 = performance.now(), t = read(), d = decide(b, t, v, { many: false, lang: c => c in words }), r = compose(b.sid || crypto.randomUUID(), d.p, d.by, t0, v); if (d.choices) r.choices = d.choices; else if (d.by !== 'choice') settle(t, d.p, r, v); keep(t); return r; };
(window as any).LOCAL = async (url: string, b: any) => { const ok = (data: unknown) => ({ status: 200, data });
  if (url === '/api/guide') return ok(await guide(b)); if (url === '/api/translate' && words[b.lang]) return ok({ status: 'ok', text: await words[b.lang]() });
  if (url === '/api/enquiry') return ok({ demo: true }); if (url === '/api/event' || url === '/api/consent') return ok({ ok: true }); return { status: 404, data: {} }; };
