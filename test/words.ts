/* Checks the hand-written translations: every line present, numbers and names untouched. Run: node test/words.ts */
import { readFileSync, existsSync, rmSync } from 'node:fs'; import { join } from 'node:path'; import { tmpdir } from 'node:os';
process.env.XC_TEST = '1'; process.env.XC_DATA = join(tmpdir(), 'xc-words-' + process.pid);
const { seedContent } = await import('../src/seed/load.ts'), { site, reload } = await import('../src/gate.ts'), { sound } = await import('../src/translate.ts'); seedContent(); reload();
const segs = [...site().seg.values()].filter(s => !s.id.startsWith('legal.')), texts = new Map(segs.map(s => [s.text, s.id])); let bad = 0;
for (const lang of ['fa', 'ar']) { const f = join(import.meta.dirname, `../src/seed/words/${lang}.tsv`); if (!existsSync(f)) { console.log(lang, 'has no file yet'); continue; } const have = new Set<string>(); for (const line of readFileSync(f, 'utf8').split('\n')) { if (!line.trim()) continue; const [k, t] = line.split('\t'), s = site().seg.get(k); if (!s) { console.log(lang, k, 'is not a known id'); bad++; } else if (!t || !sound(s.text, t)) { console.log(lang, k, 'numbers, a name or a {placeholder} do not match:', s.text, '|', t); bad++; } else have.add(s.text); }
  const miss = [...texts].filter(([t]) => !have.has(t)); console.log(lang, have.size, 'lines good,', miss.length, 'missing', miss.slice(0, 12).map(x => x[1]).join(' ')); bad += miss.length; }
rmSync(process.env.XC_DATA!, { recursive: true, force: true }); process.exitCode = bad ? 1 : 0;
