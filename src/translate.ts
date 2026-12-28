/* A display layer over approved English. The browser never sends text here, only a page address or segment ids; this side looks the words up. */
import { q, now, sha } from './db.ts';
import { site, type Seg, type Snap } from './gate.ts';
import { ask, log } from './openrouter.ts';
import { apiKey } from './config.ts';
import { fault, glossary, langOn, models, type Lang } from './settings.ts';

type Out = { status: 'ok' | 'partly' | 'fallback'; lang: string; dir: string; text: Record<string, string>; version: number };
const key = (s: string) => sha(s, 40);
export const cached = (lang: string, text: string) => q.get('SELECT text, provider FROM translation WHERE hash = ? AND lang = ? AND glossary = ?', key(text), lang, glossary().version);
export const keep = (lang: string, seg: string, english: string, text: string, provider: string) => q.run('INSERT INTO translation VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT DO UPDATE SET text = excluded.text, provider = excluded.provider, at = excluded.at', key(english), lang, glossary().version, provider, seg, text, now());
const digits = (s: string) => (s.replace(/[۰-۹]/g, d => String(d.charCodeAt(0) - 0x6f0)).replace(/[٠-٩]/g, d => String(d.charCodeAt(0) - 0x660)).match(/\d+/g) || []).sort().join();
/* brands, numbers and placeholders must come through untouched. If not, that line stays in English */
export const sound = (en: string, tr: string) => !!tr?.trim() && digits(en) === digits(tr) && glossary().keep.every(k => !en.includes(k) || tr.includes(k)) && (en.match(/\{\w+\}/g) || []).every(p => tr.includes(p)) && tr.length < en.length * 4 + 40;

const batch = async (l: Lang, segs: Seg[]) => {
  const g = glossary(), m = models().translate, items = segs.map((s, i) => ({ n: i, text: s.text })), t0 = performance.now();
  const terms = Object.entries(g.terms).filter(([, v]) => v[l.code]).map(([k, v]) => `${k} = ${v[l.code]}`).join('; ');
  const shown = JSON.stringify({ to: l.english, items }, null, 1); // this is everything that leaves
  try {
    const { data } = await ask<{ items: { n: number; text: string }[] }>({ model: m, name: 'translation', timeout: 9000, max: 6000, fast: false,
      system: `Translate short pieces of website text from English into ${l.english}. Plain, natural and precise, the register of a careful investment firm. Keep ${g.keep.join(', ')} exactly as written. Keep every number, date, currency and anything in curly braces. Do not add or explain anything.${terms ? ` Use these terms: ${terms}.` : ''} Return every item with its number.`,
      messages: [{ role: 'user', content: JSON.stringify(items) }], schema: { type: 'object', additionalProperties: false, required: ['items'], properties: { items: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['n', 'text'], properties: { n: { type: 'integer' }, text: { type: 'string' } } } } } } });
    let good = 0; for (const it of data.items) { const s = segs[it.n]; if (s && sound(s.text, it.text)) { keep(l.code, s.id, s.text, it.text.trim(), m); good++; } } log('translate', m, shown, `${good} of ${segs.length} lines kept`, performance.now() - t0);
  } catch (e: any) { log('translate', m, shown, `failed: ${e.message}`, performance.now() - t0); }
};
const busy = new Map<string, Promise<void>>();
/* `draft` is the panel's preview of something not yet public: lines that are not approved are never sent, only looked up */
export const translate = async (lang: string, ids: string[], draft?: { snap: Snap; send: boolean }): Promise<Out> => {
  const l = langOn(lang); if (!l) throw new Error('language');
  const s = draft?.snap || site(), segs = [...new Set(ids)].map(i => s.seg.get(i)).filter((x): x is Seg => !!x && !x.id.startsWith('legal.')), text: Record<string, string> = {}, base = { lang, dir: l.dir, version: s.version };
  if (fault('translate')) { await new Promise(r => setTimeout(r, 1200)); log('translate', models().translate, JSON.stringify({ to: l.english, items: segs.slice(0, 3).map((x, n) => ({ n, text: x.text })) }), 'timed out (control room)', 1200); return { status: 'fallback', text: {}, ...base }; }
  const missing = segs.filter(x => !cached(lang, x.text));
  if (missing.length && apiKey() && draft?.send !== false) { const uniq = [...new Map(missing.map(x => [x.text, x])).values()], groups: Seg[][] = []; for (let i = 0; i < uniq.length; i += 30) groups.push(uniq.slice(i, i + 30));
    await Promise.all(groups.map(g => { const k = lang + key(g.map(x => x.text).join('\n')); let p = busy.get(k); if (!p) busy.set(k, p = batch(l, g).finally(() => busy.delete(k))); return p; })); }
  const after = draft?.snap || site(); let n = 0; for (const x of segs) { if (!after.seg.has(x.id) || after.seg.get(x.id)!.text !== x.text) continue; const t = cached(lang, x.text); if (t) { text[x.id] = t.text; n++; } } // publication is checked again before anything is shown
  return { status: n === segs.length ? 'ok' : n > segs.length * .5 ? 'partly' : 'fallback', text: n > segs.length * .5 ? text : {}, ...base };
};
