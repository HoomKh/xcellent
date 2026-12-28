/* The only file that talks to OpenRouter. It sends no name, site address or visitor identifier, and asks for providers that do not keep the data. */
import { apiKey } from './config.ts';
import { q, now } from './db.ts';
import { aiCount, aiLeft } from './settings.ts';

const BASE = process.env.OPENROUTER_BASE || 'https://openrouter.ai/api/v1';
export type Usage = { model: string; ms: number; in: number; out: number; cost: number };
export class ModelError extends Error { status: number; constructor(m: string, status = 0) { super(m); this.status = status; } }
const post = async (path: string, body: any, timeout: number, signal?: AbortSignal) => {
  const key = apiKey(); if (!key) throw new ModelError('no key'); if (!aiLeft()) throw new ModelError('the limit for today is reached'); aiCount(1, 0);
  const stop = AbortSignal.timeout(Math.max(1, Math.round(timeout))), r = await fetch(BASE + path, { method: 'POST', headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' }, body: JSON.stringify(body), signal: signal ? AbortSignal.any([stop, signal]) : stop });
  if (!r.ok) { const t = (await r.text().catch(() => '')).slice(0, 300); throw new ModelError(r.status === 401 ? 'the key was not accepted' : r.status === 402 ? 'the account has no credit' : r.status === 429 ? 'too many requests' : `answered ${r.status}: ${t.replace(/sk-[\w-]+/g, '[key]')}`, r.status); }
  return r;
};
export const log = (kind: string, model: string, request: string, status: string, ms: number) => { q.run('INSERT INTO provider_log (at, kind, model, request, status, ms) VALUES (?, ?, ?, ?, ?, ?)', now(), kind, model, request, status, Math.round(ms)); q.run('DELETE FROM provider_log WHERE id <= (SELECT max(id) FROM provider_log) - 300'); };

/* one question, one JSON answer in a fixed shape */
export const ask = async <T>(o: { model: string; system: string; messages: any[]; schema: any; name: string; timeout: number; max?: number; signal?: AbortSignal; think?: 'none' | 'low'; fast?: boolean }): Promise<{ data: T; usage: Usage }> => {
  const t0 = performance.now();
  const r = await post('/chat/completions', {
    model: o.model, max_tokens: o.max ?? 300, messages: [{ role: 'system', content: o.system }, ...o.messages], reasoning: { effort: o.think ?? 'none' }, // no temperature: two of the models refuse it, and require_parameters would then find no provider
    response_format: { type: 'json_schema', json_schema: { name: o.name, strict: true, schema: o.schema } }, provider: { data_collection: 'deny', require_parameters: true, ...(o.fast === false ? {} : { sort: 'latency' }) },
  }, o.timeout, o.signal);
  const j: any = await r.json(), text = j.choices?.[0]?.message?.content; if (!text) throw new ModelError(j.error?.message || 'an empty answer');
  if (j.usage?.cost) aiCount(0, j.usage.cost); let data: T; try { data = JSON.parse(typeof text === 'string' ? text.replace(/^```(json)?|```$/g, '').trim() : JSON.stringify(text)); } catch { throw new ModelError('an answer in the wrong shape'); }
  return { data, usage: { model: j.model || o.model, ms: performance.now() - t0, in: j.usage?.prompt_tokens || 0, out: j.usage?.completion_tokens || 0, cost: j.usage?.cost || 0 } };
};
/* approved text to speech. Comes back as a WAV file */
export const speak = async (model: string, input: string, voice: string, timeout = 12000): Promise<Buffer> => { const r = await post('/audio/speech', { model, input, voice, response_format: 'wav' }, timeout), b = Buffer.from(await r.arrayBuffer()); if (b.length < 1000) throw new ModelError('no sound came back'); return b.subarray(0, 4).toString() === 'RIFF' ? b : wav(b); };
const wav = (pcm: Buffer, rate = 24000) => { const h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40); return Buffer.concat([h, pcm]); };
