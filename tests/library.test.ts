import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { parseSource } from '../tools/library/publish.ts';
import { paginate } from '../src/lib/paginate.ts';

test('frontmatter and text are parsed', () => {
  const { meta, text } = parseSource('---\nid: a\ntitle: T\ntitleAr: ع\nlevel: A1\ncategory: C\ncategoryAr: ك\norder: 3\n---\nEin Satz.\n\nNoch einer.\n');
  assert.deepEqual(meta, { id: 'a', title: 'T', titleAr: 'ع', level: 'A1', category: 'C', categoryAr: 'ك', order: 3 });
  assert.equal(text, 'Ein Satz.\n\nNoch einer.');
});

test('missing field or frontmatter is an error', () => {
  assert.throws(() => parseSource('---\nid: a\n---\nText'), /missing "title"/);
  assert.throws(() => parseSource('Nur Text'), /frontmatter/);
});

test('every library source is valid, ids unique, long enough to page', () => {
  const dir = new URL('../library/src/', import.meta.url).pathname;
  const ids = new Set<string>();
  for (const f of readdirSync(dir).filter(f => f.endsWith('.md'))) {
    const { meta, text } = parseSource(readFileSync(dir + f, 'utf8'));
    assert.match(meta.id, /^[a-z0-9-]+$/, f);
    assert.ok(!ids.has(meta.id), `duplicate id ${meta.id}`); ids.add(meta.id);
    assert.match(meta.level, /^(A1|A2|B1|B2|C1)$/, f);
    assert.ok(paginate(text).length >= 1, f);
  }
});
