// Online library: library/src/*.md -> analysed library/texts/<id>.json + library/index.json.
// Only texts whose source changed are analysed again. Run in CI (library.yml) or locally:
//   node --experimental-strip-types tools/library/publish.ts
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { paginate } from '../../src/lib/paginate.ts';

const ROOT = new URL('../../library/', import.meta.url).pathname;
const SRC = `${ROOT}src/`, OUT = `${ROOT}texts/`;
const config = readFileSync(new URL('../../src/lib/config.ts', import.meta.url), 'utf8');
const URL_ = `${/SUPABASE_URL = '([^']+)'/.exec(config)![1]}/functions/v1/analyse`;
const SECRET = process.env.APP_SECRET ?? ''; // set by CI (library.yml)
const FIELDS = ['id', 'title', 'titleAr', 'level', 'category', 'categoryAr'] as const;

export type Meta = Record<(typeof FIELDS)[number], string> & { order: number };

/** Frontmatter between --- lines, then the German text. */
export function parseSource(raw: string): { meta: Meta; text: string } {
  const m = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(raw.replace(/\r\n?/g, '\n'));
  if (!m) throw new Error('missing --- frontmatter ---');
  const meta: any = {};
  for (const line of m[1].split('\n')) {
    const kv = /^(\w+):\s*(.*)$/.exec(line.trim());
    if (kv) meta[kv[1]] = kv[2].trim();
  }
  for (const f of FIELDS) if (!meta[f]) throw new Error(`missing "${f}"`);
  meta.order = Number(meta.order ?? 100);
  return { meta, text: m[2].trim() };
}

async function analysePage(title: string, text: string, tries = 4): Promise<any[]> {
  for (let k = 1; ; k++) {
    try {
      const res = await fetch(URL_, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-app-secret': SECRET },
        body: JSON.stringify({ title, text }),
      });
      const body: any = await res.json().catch(() => ({}));
      if (!res.ok || !Array.isArray(body.sentences)) throw new Error(body.error ?? `HTTP ${res.status}`);
      return body.sentences;
    } catch (e) {
      if (k >= tries) throw e;
      console.log(`  retry ${k}: ${String(e).slice(0, 160)}`);
      await new Promise(r => setTimeout(r, 15000 * k));
    }
  }
}

async function main() {
  mkdirSync(OUT, { recursive: true });
  const files = readdirSync(SRC).filter(f => f.endsWith('.md')).sort();
  const index: any[] = [];
  const failed: string[] = [];
  let noCredit = false;
  for (const file of files) {
    const raw = readFileSync(SRC + file, 'utf8');
    const { meta, text } = parseSource(raw);
    const hash = createHash('sha256').update(raw).digest('hex').slice(0, 12);
    const outFile = `${OUT}${meta.id}.json`;
    let doc = existsSync(outFile) ? JSON.parse(readFileSync(outFile, 'utf8')) : null;
    if (doc?.hash !== hash) try {
      if (noCredit) throw new Error('skipped: no API credit');
      const pages = paginate(text);
      console.log(`${meta.id}: analysing ${pages.length} pages`);
      const analysed: any[][] = [];
      for (let i = 0; i < pages.length; i++) { // one page at a time: the API allows few parallel requests
        analysed.push(await analysePage(`${meta.title} · ${i + 1}`, pages[i]));
        console.log(`  ${i + 1}/${pages.length}`);
      }
      doc = { ...meta, hash, words: text.split(/\s+/).length, pages: analysed };
      writeFileSync(outFile, JSON.stringify(doc));
    } catch (e) {
      // keep what is done; this text is tried again in the next run
      console.log(`${meta.id}: FAILED ${String(e).slice(0, 200)}`);
      failed.push(meta.id);
      if (/credit balance/.test(String(e))) noCredit = true; // don't try the other changed texts
      continue;
    } else console.log(`${meta.id}: unchanged`);
    const { pages, ...entry } = doc;
    index.push({ ...entry, ...meta, pages: pages.length });
  }
  const sources = new Set(files.map(f => parseSource(readFileSync(SRC + f, 'utf8')).meta.id));
  for (const f of readdirSync(OUT)) if (!sources.has(f.replace(/\.json$/, ''))) rmSync(OUT + f); // deleted sources only
  index.sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
  writeFileSync(`${ROOT}index.json`, JSON.stringify(index, null, 1) + '\n');
  console.log(`index: ${index.length} texts`);
  if (failed.length) { console.log(`not published yet: ${failed.join(', ')}`); process.exitCode = 1; }
}

if (import.meta.url === `file://${process.argv[1]}`) await main();
