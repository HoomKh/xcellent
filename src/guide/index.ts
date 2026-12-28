/* What the guide is allowed to quote: approved excerpts of what is public right now, each with an id, a source and a revision. */
import { site, onChange, nameOf, type Snap } from '../gate.ts';
export type Entry = { id: string; act: string; service: string; title: string; url: string; segs: string[]; text: string; rev: number; reviewed: string };
export type Index = { version: number; entries: Entry[]; by: Map<string, Entry>; prompt: string };
let made: Index | null = null; onChange(() => { made = null; });

export const index = (s: Snap = site()): Index => {
  if (made && made.version === s.version) return made;
  const entries: Entry[] = [], add = (id: string, act: string, title: string, url: string, segs: string[], rev: number, reviewed: string) => { const have = segs.filter(x => s.seg.has(x)); if (have.length) entries.push({ id, act, service: act.slice(0, 2), title, url, segs: have, text: have.map(x => s.seg.get(x)!.text.replace(/([^.?!…])$/, '$1.')).join(' '), rev, reviewed: reviewed.slice(0, 10) }); };
  for (const v of s.services) { const u = `/en/services/${v.slug}/`, a = v.on[0], put = (k: string, hash: string, segs: string[]) => add(`${v.id}.${k}`, a, v.name, u + hash, segs, v.rev, v.modified);
    put('lead', '', [`${v.id}.lead`]); put('client', '#who', [`${v.id}.client`, ...(v.note ? [`${v.id}.note`] : [])]); put('inputs', '#inputs', v.inputs.map((_, i) => `${v.id}.inputs.${i}`));
    if (v.steps.length) put('steps', '#steps', v.steps.map((_, i) => `${v.id}.steps.${i}.0`)); put('limits', '#limits', v.limits.map((_, i) => `${v.id}.limits.${i}`));
    for (const [p, d] of Object.entries(v.parts || {})) if (v.on.length > 1) add(`${v.id}${p}.part`, v.id + p, `${v.name}: ${d[0]}`, u + '#parts', [`${v.id}.parts.${p}.1`], v.rev, v.modified); }
  for (const a of s.answers) add(`ans.${a.id}`, a.act || '', a.q, a.act ? `/en/services/${s.services.find(x => a.act!.startsWith(x.id))!.slug}/` : `/en/approach/#q-${a.id}`, [`ans.${a.id}.a`], s.answersRev, s.routes.get('/en/approach/')?.modified || '');
  for (const a of s.articles) if (a.listed) { add(`art.${a.slug}`, a.act, a.title, `/en/insights/${a.slug}/`, [`art.${a.slug}.summary`], a.rev, a.reviewed || a.modified); (a.sections || []).forEach((_: any, i: number) => add(`art.${a.slug}.${i}`, a.act, `${a.title}: ${a.sections[i][0]}`, `/en/insights/${a.slug}/#p${i}`, [`art.${a.slug}.sections.${i}.1.0`], a.rev, a.reviewed || a.modified)); }
  (s.pages.approach?.steps || []).forEach((x: any, i: number) => add(`how.${i}`, '', `${s.pages.approach.title}: ${x[0]}`, '/en/approach/#steps', [`page.approach.steps.${i}.1`], s.routes.get('/en/approach/')!.rev, s.routes.get('/en/approach/')!.modified));
  const prompt = entries.map(e => `${e.id} | ${e.act ? nameOf(e.act, s) : 'About the site'} | ${e.id.startsWith('ans.') ? e.title + ' ' : ''}${e.text}`).join('\n');
  return made = { version: s.version, entries, by: new Map(entries.map(e => [e.id, e])), prompt };
};
