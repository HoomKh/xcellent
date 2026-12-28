/* An address in, a page out. Kept until the next public change. */
import { site, onChange, type Snap } from '../gate.ts';
import { q } from '../db.ts';
import { SITE_URL } from '../config.ts';
import { crawlers } from '../settings.ts';
import { Page } from './html.ts';
import * as P from './pages.ts';

type Out = { status: number; html: string; ids: string[]; modified?: string };
const kept = new Map<string, Out>(); onChange(() => kept.clear()); export const drop = () => kept.clear();
export const draw = (path: string, s: Snap = site(), preview: Page['preview'] = null): Out => {
  const r = s.routes.get(path), c = new Page(s, path, preview); let html: string;
  if (!r) { const gone = !!wasThere(path); html = P.nothing(c, gone); return { status: gone ? 410 : 404, html, ids: [...c.used] }; }
  if (r.type === 'home') html = P.home(c); else if (r.type === 'service') html = P.service(c, s.services.find(v => v.id === r.key)!); else if (r.type === 'article') html = P.article(c, s.articles.find(a => a.slug === r.key)!); else if (r.type === 'campaign') html = P.campaign(c, s.campaigns.find(a => a.slug === r.key)!); else if (r.type === 'legal') html = P.legal(c, r.key);
  else html = ({ services: P.services, approach: P.approach, about: P.about, insights: P.insights, contact: P.contact } as Record<string, (c: Page) => string>)[r.key](c);
  return { status: 200, html, ids: [...c.used], modified: r.modified };
};
export const page = (path: string): Out => { const had = kept.get(path); if (had) return had; const o = draw(path); if (kept.size < 300) kept.set(path, o); return o; };
const TYPE: Record<string, string> = { services: 'service', insights: 'article', campaigns: 'campaign' };
/* was there ever a published page here? */
const wasThere = (path: string) => { const m = path.match(/^\/en\/(services|insights|campaigns)\/([\w-]+)\/$/); return m && q.get("SELECT 1 FROM doc WHERE type = ? AND slug = ? AND (live_rev IS NOT NULL)", TYPE[m[1]], m[2]); };
export const contactPage = (o: { topic?: string; done?: string; error?: string }) => P.contact(new Page(site(), '/en/contact/'), o);

export const sitemap = () => `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${[...site().routes.values()].filter(r => r.index).map(r => `<url><loc>${SITE_URL}${r.path}</loc><lastmod>${r.modified.slice(0, 10)}</lastmod></url>`).join('\n')}\n</urlset>\n`;
const SEARCH = ['Googlebot', 'Bingbot', 'OAI-SearchBot', 'Claude-SearchBot', 'PerplexityBot', 'DuckDuckBot', 'Applebot'], TRAIN = ['GPTBot', 'Google-Extended', 'ClaudeBot', 'CCBot', 'Applebot-Extended', 'Bytespider', 'meta-externalagent', 'Amazonbot'], KEEP = 'Disallow: /staff/\nDisallow: /api/\nAllow: /api/content';
export const robots = () => { const c = crawlers(); return `# Search and answer engines\n${SEARCH.map(b => `User-agent: ${b}`).join('\n')}\n${c.search ? KEEP : 'Disallow: /'}\n\n# Collecting text to train models\n${TRAIN.map(b => `User-agent: ${b}`).join('\n')}\n${c.train ? KEEP : 'Disallow: /'}\n\nUser-agent: *\n${KEEP}\n\nSitemap: ${SITE_URL}/sitemap.xml\n`; };
