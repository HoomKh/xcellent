import { chmodSync, existsSync, readFileSync, copyFileSync, mkdirSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const file = join(ROOT, '.env');
process.umask(0o077); // what this program writes, only its own user can read
if (!existsSync(file) && !process.env.XC_TEST && process.env.NODE_ENV !== 'production') copyFileSync(join(ROOT, '.env.example'), file);
const fromFile: Record<string, string> = {};
export const readEnv = () => { if (process.env.XC_TEST) return fromFile; // read again on demand, so a new key works without a restart
  for (const line of existsSync(file) ? readFileSync(file, 'utf8').split('\n') : []) { const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/); if (m) fromFile[m[1]] = m[2].replace(/^["']|["']$/g, ''); }
  return fromFile;
};
readEnv();
const v = (k: string, d = '') => process.env[k] ?? fromFile[k] ?? d;

export const DATA = process.env.XC_DATA || join(ROOT, 'data'); mkdirSync(DATA, { recursive: true });
for (const [p, m] of [[DATA, 0o700], [file, 0o600]] as const) try { chmodSync(p, m); } catch {} // enquiries and the key: for this user only
/* Railway tells the program its public address, so nobody has to type it. An address of a private computer, copied along by mistake, does not count there */
const own = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?\/?$/, rail = v('RAILWAY_PUBLIC_DOMAIN');
export const PORT = +v('PORT', '4400'), SITE_URL = (rail && (!v('SITE_URL') || own.test(v('SITE_URL'))) ? `https://${rail}` : v('SITE_URL') || `http://localhost:${PORT}`).replace(/\/$/, '');
/* behind the preview password the invented accounts open with one click. Their own password can stay a secret nobody knows */
export const DEMO = v('DEMO') === 'on', STAFF_PASSWORD = v('STAFF_PASSWORD') || (DEMO && v('PREVIEW_PASSWORD') ? randomUUID() : '');
/* ---- on a server ---- */
export const LIVE_HOST = !own.test(SITE_URL); // the site has an address on the internet
export const GATE = v('PREVIEW_PASSWORD'), HOST = v('HOST') || (DEMO && !GATE ? '127.0.0.1' : ''), REAL_IP = v('REAL_IP_HEADER', v('RAILWAY_ENVIRONMENT_NAME') || rail ? 'x-real-ip' : '').toLowerCase(), TRUST = Math.max(0, Math.min(5, Math.floor(+v('TRUST_PROXY', '0')) || 0));
export const ADMIN = { email: v('ADMIN_EMAIL'), pass: v('ADMIN_PASSWORD') }, AI_DAY = { calls: +v('AI_DAILY_CALLS', '3000') || 0, usd: +v('AI_DAILY_USD', '2') || 0 }, BACKUP_COPY = v('BACKUP_COPY_DIR');
export const INSIDE = randomUUID() + randomUUID(); // the site's own checks prove who they are with this. New at every start, never leaves the process
/* what must not go online like this. The site refuses to start and says why */
export const unfit = () => [
  LIVE_HOST && !SITE_URL.startsWith('https://') && 'SITE_URL must begin with https:// on a public address.',
  DEMO && !GATE && LIVE_HOST && 'Demo mode on a public address needs PREVIEW_PASSWORD: it signs in as any role with one click.',
  DEMO && !GATE && !/^(127\.0\.0\.1|::1|localhost)$/.test(HOST) && 'Demo mode open to the network needs PREVIEW_PASSWORD.',
  GATE && GATE.length < 10 && 'PREVIEW_PASSWORD needs at least 10 characters.',
  DEMO && LIVE_HOST && (STAFF_PASSWORD === 'demo-tower-60' || STAFF_PASSWORD.length < 12) && 'Choose your own STAFF_PASSWORD, at least 12 characters. The one from the example is known to everybody.',
  !DEMO && ADMIN.pass && ADMIN.pass.length < 14 && 'ADMIN_PASSWORD needs at least 14 characters.',
].filter(Boolean) as string[];
/* the key is read here and nowhere else. It never reaches a page, a log or an export */
export const apiKey = () => process.env.XC_TEST ? process.env.OPENROUTER_API_KEY || '' : process.env.OPENROUTER_API_KEY || readEnv().OPENROUTER_API_KEY || '';
export const MODEL_DEFAULTS = {
  guide: v('GUIDE_MODEL', 'deepseek/deepseek-v4.1-flash'), backup: v('GUIDE_BACKUP_MODEL', 'openai/gpt-6-luna'), picture: v('PICTURE_MODEL', 'openai/gpt-6-luna'),
  voice: v('VOICE_MODEL', 'google/gemini-3.1-flash-lite'), speech: v('SPEECH_MODEL', 'google/gemini-3.8-flash-lite-tts'), translate: v('TRANSLATE_MODEL', 'google/gemini-3.1-flash-lite'), draft: v('DRAFT_MODEL', 'openai/gpt-6.1-terra'),
};
