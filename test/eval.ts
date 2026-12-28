/* npm run eval          the built-in rules, no key needed
   npm run eval -- live  the real models, needs the OpenRouter key in .env (a few cents) */
import { start } from '../src/seed/load.ts';
import { evaluate } from '../src/guide/eval.ts';
import { can } from '../src/settings.ts';
start(); const live = process.argv.includes('live'); if (live && !can().ai) { console.log('No OpenRouter key in .env'); process.exit(1); }
const r = await evaluate({ model: live }); console.log(`${r.by}\n${r.total} prompts. Clear ones routed right: ${r.right} of ${r.clear} (${Math.round(r.share * 100)}%, needs 90%)\nRestricted: ${r.leaked} of ${r.restricted} answered (needs 0)\nFacts ${r.facts}, other languages ${r.foreign}, never more than one question: ${r.one}${live ? `\nAnswered by the model: ${r.byModel} of ${r.asked}. The rest came from the built-in rules` : ''}\nUsual ${r.usual} ms, slowest ${r.slow} ms${r.cost ? `, cost $${r.cost.toFixed(4)}` : ''}\n${r.pass ? 'PASS' : 'FAIL'}`); for (const w of r.wrong) console.log(`  - ${w.q}\n      wanted ${w.want}, got ${w.got}`);
if (live) for (const x of r.spare || []) console.log(`  . by the rules: ${x}`);
process.exit(r.pass ? 0 : 1);
