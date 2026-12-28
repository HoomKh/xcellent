/* A first draft for an editor. It lands in the panel as a draft, marked as AI help, and cannot go live without a person who approves it. */
import { ask, log } from '../openrouter.ts';
import { models } from '../settings.ts';
import { SERVICES, type Article } from '../seed/content.ts';
import { now } from '../db.ts';
import { Refused } from '../content.ts';
export const draftArticle = async (act: string, brief: string): Promise<any> => { const s = SERVICES.find(x => act.startsWith(x.id))!, m = models().draft, t0 = performance.now(), arr = (o: any) => ({ type: 'array', items: o });
  try { const { data } = await ask<{ title: string; summary: string; sections: { heading: string; paragraphs: string[] }[] }>({ model: m, name: 'article', timeout: 60000, max: 3000, think: 'low', fast: false,
    system: `Write a first draft of a short article for the website of an investment consultancy. Plain English, short sentences, calm and concrete, no sales language, no em dashes. Three sections of two short paragraphs. General information only: never advise a reader what to do with money, never promise or predict a return, never name a person or company, never state a number, law or fact that the brief does not contain. If something needs a source, write "[source needed]". The article belongs to this service: ${s.name}. ${s.lead}`,
    messages: [{ role: 'user', content: brief.slice(0, 2000) }], schema: { type: 'object', additionalProperties: false, required: ['title', 'summary', 'sections'], properties: { title: { type: 'string' }, summary: { type: 'string' }, sections: arr({ type: 'object', additionalProperties: false, required: ['heading', 'paragraphs'], properties: { heading: { type: 'string' }, paragraphs: arr({ type: 'string' }) } }) } } });
    log('draft', m, '(an editor’s brief)', 'written', performance.now() - t0); return { act, k: s.k, title: data.title.slice(0, 120), summary: data.summary, author: 'Xcellent editorial desk', reviewer: 'To be named', reviewed: now().slice(0, 10), sections: data.sections.map(x => [x.heading, x.paragraphs]), evidence: [] } satisfies Omit<Article, 'slug'>;
  } catch (e: any) { log('draft', m, '(an editor’s brief)', `failed: ${e.message}`.slice(0, 200), performance.now() - t0); throw new Refused(`The model did not answer: ${e.message}. You can still start an empty draft.`); } };
