/* Every test file gets its own site: its own empty folder, its own port, its own invented staff. Nothing touches the real data. */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { after } from 'node:test';
import type { AddressInfo } from 'node:net';
export const open = async (o: { key?: boolean; enquiries?: boolean; env?: Record<string, string> } = {}) => {
  const dir = mkdtempSync(join(tmpdir(), 'xc-test-')), port = 20000 + Math.floor(Math.random() * 30000), M = await import('./mock.ts'); await new Promise<void>(r => M.mock.listen(0, '127.0.0.1', r));
  for (const k of ['HOST', 'TRUST_PROXY', 'PREVIEW_PASSWORD', 'ADMIN_EMAIL', 'ADMIN_PASSWORD', 'BACKUP_COPY_DIR', 'NODE_ENV', 'AI_DAILY_CALLS', 'AI_DAILY_USD']) delete process.env[k];
  Object.assign(process.env, { XC_TEST: '1', XC_DATA: dir, DEMO: o.enquiries === false ? 'off' : 'on', PORT: String(port), SITE_URL: `http://127.0.0.1:${port}`, STAFF_PASSWORD: randomUUID(), OPENROUTER_BASE: `http://127.0.0.1:${(M.mock.address() as AddressInfo).port}`, OPENROUTER_API_KEY: o.key ? 'test-key' : '', INDEXNOW_BASE: '', ...o.env });
  const S = await import('../src/server.ts'), L = await import('../src/seed/load.ts'), A = await import('../src/auth.ts'); L.start(); if (o.enquiries === false && !o.env) L.seedStaff(); await new Promise<void>(r => S.app.listen(port, '127.0.0.1', r)); const base = `http://127.0.0.1:${port}`, tokens: Record<string, string> = {};
  after(async () => { S.app.closeAllConnections(); S.app.close(); M.mock.closeAllConnections(); M.mock.close(); await new Promise(r => setTimeout(r, 60)); rmSync(dir, { recursive: true, force: true }); });
  type O = { as?: string; form?: Record<string, any>; json?: any; headers?: Record<string, string>; method?: string };
  const visit = async (p: string, v: O = {}) => { S.calm(); const h: Record<string, string> = { origin: base, ...v.headers }; if (v.as) h.cookie = `xc=${tokens[v.as] ??= A.demoIn(v.as)!}`; if (v.json) h['content-type'] = 'application/json'; const r = await fetch(base + p, { redirect: 'manual', method: v.method || (v.form || v.json ? 'POST' : 'GET'), headers: h, body: v.form ? new URLSearchParams(v.form as any) : v.json ? JSON.stringify(v.json) : undefined }); const text = await r.text(); return { status: r.status, text, headers: r.headers, to: r.headers.get('location') || '', json: () => JSON.parse(text) }; };
  const db = await import('../src/db.ts'); return { base, visit, tokens, mock: M, S, L, A, q: db.q, crm: db.crm, db, enquire: (x: any = {}) => visit('/api/enquiry', { json: { name: 'Test Person', email: 'test@example.com', role: 'investor', topic: 'S4', message: 'An invented question.', form_key: 'k-' + randomUUID(), ...x } }) };
};
