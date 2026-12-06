// Library sources -> the exact pages and sentences the app shows (for offline analysis).
//   node --experimental-strip-types tools/library/pages.ts > tools/library/work/pages.json
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { sentences } from '../../supabase/functions/_shared/sentences.ts';
import { paginate } from '../../src/lib/paginate.ts';
import { parseSource } from './publish.ts';

const SRC = new URL('../../library/src/', import.meta.url).pathname;
const out = readdirSync(SRC).filter(f => f.endsWith('.md')).sort().map(f => {
  const raw = readFileSync(SRC + f, 'utf8');
  const { meta, text } = parseSource(raw);
  return {
    meta, hash: createHash('sha256').update(raw).digest('hex').slice(0, 12), words: text.split(/\s+/).length,
    pages: paginate(text).map(p => sentences(p)),
  };
});
console.log(JSON.stringify(out));
