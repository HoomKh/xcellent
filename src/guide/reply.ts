/* How an answer is chosen and put together when no model is asked. There is no database and no network in here, so the server and a copy of the site
   without a server (src/pages) run exactly the same lines. */
import type { Index } from './index.ts';
import { foreign, guard, offline, PRIVATE, type Pick, type State } from './rules.ts';

export type Reply = { sid: string; outcome: string; line: { id: string; text: string } | null; cites: { id: string; title: string; url: string; segs: { id: string; text: string }[]; rev: number; reviewed: string }[]; choices: { label: string; seg: string; say?: string; choice?: string }[]; act: string | null; k: number | null; person: boolean; manual: boolean; by: 'choice' | 'rules' | 'model'; ms: number; heard?: string };
/* what is public right now, as far as an answer needs it */
export type View = { ix: Index; lines: Record<string, string>; text: (seg: string) => string | undefined; services: { id: string; name: string }[]; topics: { act: string; k: number }[] };
export type Asked = { text?: string; choice?: string; lang?: string };

export const choicesOf = (lang: string, v: View): Reply['choices'] => [...v.services.map(s => ({ label: s.name, seg: `${s.id}.name`, choice: s.id })), ...(lang === 'en' ? [] : ['start', 'fees', 'after'].filter(a => v.text(`ans.${a}.q`)).map(a => ({ label: v.text(`ans.${a}.q`)!, seg: `ans.${a}.q`, choice: `ans.${a}` })))];
export const compose = (sid: string, p: Pick, by: Reply['by'], t0: number, v: View): Reply => {
  const cites = p.cite.map(c => v.ix.by.get(c)).filter(e => !!e); if (p.cite.length && !cites.length) p = { cite: [], line: 'withdrawn', outcome: 'person', sure: 1 };
  const topic = p.act ? v.topics.find(t => t.act === p.act) : undefined, line = p.ask || p.line;
  return { sid, outcome: p.outcome, line: line ? { id: `line.${line}`, text: v.lines[line] } : null, cites: cites.map(e => ({ id: e.id, title: e.title, url: e.url, segs: e.segs.map(x => ({ id: x, text: v.text(x)! })), rev: e.rev, reviewed: e.reviewed })),
    choices: p.ask === 'askProposal' ? [{ label: 'Yes, we do', seg: '', say: 'Yes, we do' }, { label: 'Not yet', seg: '', say: 'Not yet' }] : p.ask === 'askSide' ? [{ label: 'We are investing', seg: '', say: 'We are investing' }, { label: 'We are looking for investment', seg: '', say: 'We are looking for investment' }] : [],
    act: topic ? topic.act : null, k: topic ? topic.k : null, person: ['person', 'no-advice', 'blocked', 'question', 'language'].includes(p.outcome), manual: false, by, ms: Math.round(performance.now() - t0) };
};
/* `open` means a model may still improve on this answer. Everything else is final: a button, a language we do not chat in, a fixed limit */
export type Decided = { p: Pick; by: 'choice' | 'rules'; clean: string; open: boolean; choices?: Reply['choices'] };
export const decide = (a: Asked, t: State, v: View, o: { many: boolean; lang: (code: string) => boolean }): Decided => {
  if (a.choice) { const e = v.ix.by.get(a.choice.startsWith('ans.') ? a.choice : `${a.choice}.lead`); if (e?.service) t.last = e.service; return { p: e ? { cite: [e.id], line: e.act ? 'found' : 'fact', act: e.act || undefined, outcome: e.act ? 'service' : 'fact', sure: 1 } : { cite: [], line: 'withdrawn', outcome: 'person', sure: 1 }, by: 'choice', clean: '', open: false }; }
  const text = (a.text || '').normalize('NFC').replace(/[\u0000-\u001f\u200b\u2060]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 400), odd = foreign(text), other = odd && o.many; // off by default: the brief asks for fixed options in other languages
  if (odd && !other || a.lang && a.lang !== 'en' && o.lang(a.lang) && !text) return { p: { cite: [], line: '', outcome: 'language', sure: 1 }, by: 'rules', clean: '', open: false, choices: choicesOf(a.lang || 'en', v) };
  const clean = text.replace(PRIVATE, '[removed]'), fixed = clean ? guard(clean, v.ix) : null;
  return { p: fixed || (clean && !other ? offline(clean, v.ix, t) : { cite: [], line: 'unsure', outcome: 'person', sure: 0 }), by: 'rules', clean, open: !fixed };
};
/* what the next question may refer back to */
export const settle = (t: State, p: Pick, r: Reply, v: View, late = false) => { r.manual = late || r.outcome === 'person' && !r.cites.length; t.pending = p.ask; if (p.ask) t.asked++; const s = r.cites.map(c => v.ix.by.get(c.id)?.service).find(Boolean); if (s) t.last = s; return r; };
