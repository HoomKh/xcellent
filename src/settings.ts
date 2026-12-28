/* What the client's own administrator can change without a new release. */
import { setting, setSetting } from './db.ts';
import { AI_DAY, apiKey, DEMO, MODEL_DEFAULTS } from './config.ts';
export type Lang = { code: string; name: string; english: string; dir: 'ltr' | 'rtl'; on: boolean };
export const LANGS: Lang[] = [
  { code: 'ar', name: 'العربية', english: 'Arabic', dir: 'rtl', on: true }, { code: 'fa', name: 'فارسی', english: 'Persian', dir: 'rtl', on: true }, { code: 'de', name: 'Deutsch', english: 'German', dir: 'ltr', on: false },
  { code: 'fr', name: 'Français', english: 'French', dir: 'ltr', on: false }, { code: 'ru', name: 'Русский', english: 'Russian', dir: 'ltr', on: false }, { code: 'tr', name: 'Türkçe', english: 'Turkish', dir: 'ltr', on: false }, { code: 'zh', name: '中文', english: 'Chinese', dir: 'ltr', on: false }, { code: 'ur', name: 'اردو', english: 'Urdu', dir: 'rtl', on: false },
];
export const langs = () => { const on: Record<string, boolean> = setting('langs', {}); return LANGS.map(l => ({ ...l, on: on[l.code] ?? l.on })); };
export const langOn = (c: string) => langs().find(l => l.code === c && l.on);
export const guideSet = () => ({ on: true, ai: true, voice: true, picture: true, speech: true, many: false, ...setting('guide', {}) }) as Record<'on' | 'ai' | 'voice' | 'picture' | 'speech' | 'many', boolean>;
export const models = () => ({ ...MODEL_DEFAULTS, ...setting('models', {}) }) as typeof MODEL_DEFAULTS;
export const glossary = () => ({ version: 'g1', keep: ['Xcellent', 'Xcellent Global Investment Consultant L.L.C.'], terms: { 'due diligence': { fa: 'بررسی پیش از معامله', ar: 'العناية الواجبة' } }, ...setting('glossary', {}) }) as { version: string; keep: string[]; terms: Record<string, Record<string, string>> };
export const hours = () => ({ from: 9, to: 18, days: [1, 2, 3, 4, 5], zone: 'Asia/Dubai', offset: 4, assign: 15, reply: 120, ...setting('hours', {}) }) as { from: number; to: number; days: number[]; zone: string; offset: number; assign: number; reply: number };
/* things the control room breaks on purpose */
export type Fault = 'crmLose' | 'crmDown' | 'translate' | 'guideSlow' | 'storage';
export const fault = (f: Fault) => DEMO && !!setting<Record<string, boolean>>('faults', {})[f];
export const setFault = (f: Fault, on: boolean) => setSetting('faults', { ...setting('faults', {}), [f]: on });
export const crawlers = () => ({ search: true, train: false, ...setting('crawlers', {}) }) as { search: boolean; train: boolean };
/* what the client's own people set for search engines: the two ownership codes, and whether changes are announced */
export const search = () => ({ google: '', bing: '', announce: false, key: '', ...setting('search', {}) }) as { google: string; bing: string; announce: boolean; key: string };
/* a ceiling on what the models may cost in one day. Reached means: the guide answers from its rules, and the site stays up */
export const aiLimit = () => ({ ...AI_DAY, ...setting('aiLimit', {}) }) as { calls: number; usd: number };
const today = () => new Date().toISOString().slice(0, 10);
export const aiUsed = () => { const u = setting('aiUsed', { day: '', calls: 0, usd: 0 }); return (u.day === today() ? u : { day: today(), calls: 0, usd: 0 }) as { day: string; calls: number; usd: number }; };
export const aiCount = (calls: number, usd: number) => { const u = aiUsed(); setSetting('aiUsed', { day: u.day, calls: u.calls + calls, usd: u.usd + usd }); };
export const aiLeft = () => { const l = aiLimit(), u = aiUsed(); return u.calls < l.calls && u.usd < l.usd; };
export const can = () => { const g = guideSet(), k = !!apiKey() && aiLeft(); return { guide: g.on, ai: g.on && g.ai && k, voice: g.on && g.voice && k, picture: g.on && g.picture && k, speech: g.on && g.speech && k, many: g.on && g.ai && g.many && k, key: !!apiKey() }; };
