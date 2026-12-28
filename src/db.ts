import { DatabaseSync } from 'node:sqlite';
import { randomBytes, randomUUID, createHash } from 'node:crypto';
import { join } from 'node:path';
import { DATA } from './config.ts';

/* One file for the site, one for the stand-in CRM: they never share a transaction, just like the real ones. */
export const db = new DatabaseSync(join(DATA, 'site.db')), crmDb = new DatabaseSync(join(DATA, 'crm.db'));
for (const d of [db, crmDb]) d.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 3000;');

export const SCHEMA = `
CREATE TABLE IF NOT EXISTS setting (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS activity (id TEXT PRIMARY KEY, service TEXT NOT NULL, part TEXT, live INTEGER NOT NULL DEFAULT 1, changed_at TEXT, changed_by TEXT);
CREATE TABLE IF NOT EXISTS doc (id TEXT PRIMARY KEY, type TEXT NOT NULL, slug TEXT NOT NULL, title TEXT NOT NULL, act TEXT, status TEXT NOT NULL, live_rev INTEGER, owner TEXT, audience TEXT, market TEXT, code TEXT UNIQUE, listed INTEGER NOT NULL DEFAULT 1, publish_at TEXT, expires_at TEXT, created_at TEXT, updated_at TEXT, UNIQUE(type, slug));
CREATE TABLE IF NOT EXISTS revision (doc TEXT NOT NULL REFERENCES doc(id), n INTEGER NOT NULL, body TEXT NOT NULL, state TEXT NOT NULL, author TEXT, approver TEXT, ai INTEGER NOT NULL DEFAULT 0, note TEXT, at TEXT, approved_at TEXT, PRIMARY KEY (doc, n));
CREATE TABLE IF NOT EXISTS translation (hash TEXT NOT NULL, lang TEXT NOT NULL, glossary TEXT NOT NULL, provider TEXT NOT NULL, segment TEXT, text TEXT NOT NULL, at TEXT, PRIMARY KEY (hash, lang, glossary));
CREATE TABLE IF NOT EXISTS person (id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, name TEXT);
CREATE TABLE IF NOT EXISTS enquiry (id TEXT PRIMARY KEY, ref TEXT UNIQUE NOT NULL, form_key TEXT UNIQUE NOT NULL, at TEXT NOT NULL, person TEXT REFERENCES person(id), name TEXT, email TEXT, role TEXT, pipeline TEXT, topic TEXT, message TEXT, market TEXT, timing TEXT, organisation TEXT, phone TEXT, callback INTEGER DEFAULT 0, lang TEXT, campaign TEXT, channel TEXT, analytics INTEGER DEFAULT 0, marketing INTEGER DEFAULT 0, notice TEXT, owner TEXT, backup TEXT, replied_at TEXT, kind TEXT NOT NULL DEFAULT 'valid');
CREATE TABLE IF NOT EXISTS consent (id INTEGER PRIMARY KEY, subject TEXT, purpose TEXT, granted INTEGER, notice TEXT, at TEXT);
CREATE TABLE IF NOT EXISTS job (id TEXT PRIMARY KEY, enquiry TEXT NOT NULL REFERENCES enquiry(id), key TEXT UNIQUE NOT NULL, payload TEXT NOT NULL, hash TEXT NOT NULL, state TEXT NOT NULL, tries INTEGER NOT NULL DEFAULT 0, next_at INTEGER, created_at TEXT, done_at TEXT, trail TEXT NOT NULL DEFAULT '[]');
CREATE TABLE IF NOT EXISTS review (enquiry TEXT PRIMARY KEY REFERENCES enquiry(id), who INTEGER, decision INTEGER, scope INTEGER, channel INTEGER, qualified INTEGER, reason TEXT, next_action TEXT, by TEXT, at TEXT);
CREATE TABLE IF NOT EXISTS meeting (id TEXT PRIMARY KEY, enquiry TEXT NOT NULL REFERENCES enquiry(id), at TEXT, state TEXT NOT NULL, by TEXT, changed_at TEXT);
CREATE TABLE IF NOT EXISTS engagement (enquiry TEXT PRIMARY KEY REFERENCES enquiry(id), signed_at TEXT, by TEXT);
CREATE TABLE IF NOT EXISTS event (id INTEGER PRIMARY KEY, at TEXT, name TEXT, enquiry TEXT, campaign TEXT, channel TEXT, service TEXT, lang TEXT, UNIQUE(name, enquiry));
CREATE TABLE IF NOT EXISTS spend (month TEXT, channel TEXT, campaign TEXT, amount REAL, PRIMARY KEY (month, channel, campaign));
CREATE TABLE IF NOT EXISTS guide_log (id INTEGER PRIMARY KEY, at TEXT, outcome TEXT, service TEXT, cited TEXT, input TEXT, path TEXT, model TEXT, ms INTEGER, tokens_in INTEGER, tokens_out INTEGER, cost REAL);
CREATE TABLE IF NOT EXISTS provider_log (id INTEGER PRIMARY KEY, at TEXT, kind TEXT, model TEXT, request TEXT, status TEXT, ms INTEGER);
CREATE TABLE IF NOT EXISTS withdrawal (id INTEGER PRIMARY KEY, at TEXT, target TEXT, by TEXT, version INTEGER, checks TEXT);
CREATE TABLE IF NOT EXISTS audit (id INTEGER PRIMARY KEY, at TEXT, who TEXT, role TEXT, action TEXT, target TEXT, detail TEXT);
CREATE TABLE IF NOT EXISTS staff (id TEXT PRIMARY KEY, name TEXT, email TEXT UNIQUE, role TEXT, side TEXT, pass TEXT, totp TEXT, active INTEGER NOT NULL DEFAULT 1);
CREATE TABLE IF NOT EXISTS session (id TEXT PRIMARY KEY, staff TEXT REFERENCES staff(id), expires INTEGER);
CREATE TABLE IF NOT EXISTS notice (key TEXT PRIMARY KEY, at TEXT, text TEXT, enquiry TEXT);
CREATE TABLE IF NOT EXISTS redirect (from_path TEXT PRIMARY KEY, to_path TEXT NOT NULL, at TEXT, by TEXT, hits INTEGER NOT NULL DEFAULT 0);
CREATE INDEX IF NOT EXISTS enquiry_at ON enquiry(at);
`;
db.exec(SCHEMA);
crmDb.exec(`CREATE TABLE IF NOT EXISTS record (key TEXT PRIMARY KEY, number INTEGER, hash TEXT, payload TEXT, received_at TEXT, stage TEXT, meeting TEXT, signed TEXT, writes INTEGER DEFAULT 1);`);

type Row = Record<string, any>;
const cache = new Map<string, any>(), prep = (d: DatabaseSync, sql: string) => { const k = (d === db ? 'a' : 'b') + sql; let s = cache.get(k); if (!s) cache.set(k, s = d.prepare(sql)); return s; };
const maker = (d: DatabaseSync) => ({
  all: (sql: string, ...a: any[]): Row[] => prep(d, sql).all(...a), get: (sql: string, ...a: any[]): Row | undefined => prep(d, sql).get(...a),
  run: (sql: string, ...a: any[]) => prep(d, sql).run(...a), n: (sql: string, ...a: any[]): number => Number(Object.values(prep(d, sql).get(...a) || { n: 0 })[0] ?? 0),
});
export const q = maker(db), crm = maker(crmDb);
let depth = 0;
export const tx = <T>(f: () => T): T => { if (depth) return f(); depth++; db.exec('BEGIN IMMEDIATE'); try { const r = f(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } finally { depth--; } };
export const forget = () => cache.clear();

export const id = () => randomUUID(), now = () => new Date().toISOString(), sha = (s: string, n = 32) => createHash('sha256').update(s).digest('hex').slice(0, n);
export const ref = () => 'XC-' + [...randomBytes(6)].map(b => 'ACDEFHJKMNPRTWXY3479'[b % 20]).join('');
export const setting = <T = any>(key: string, d?: T): T => { const r = q.get('SELECT value FROM setting WHERE key = ?', key); return r ? JSON.parse(r.value) : d as T; };
export const setSetting = (key: string, value: unknown) => q.run('INSERT INTO setting VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', key, JSON.stringify(value));
export type Who = { id: string; name: string; role: string; side: string; email?: string; second?: number };
export const audit = (who: Who | null, action: string, target = '', detail = '') => q.run('INSERT INTO audit (at, who, role, action, target, detail) VALUES (?, ?, ?, ?, ?, ?)', now(), who?.name || 'System', who?.role || 'system', action, target, detail);
