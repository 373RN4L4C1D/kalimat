import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { paginate } from '../src/lib/paginate.ts';
import { sentences } from '../supabase/functions/_shared/sentences.ts';

const words = (s: string) => s.split(/\s+/).filter(Boolean).length;
const BOOK = readFileSync(new URL('./fixtures/testbuch.txt', import.meta.url), 'utf8');

test('pages stay near the size and end at a sentence', () => {
  const pages = paginate(BOOK);
  assert.ok(pages.length >= 6 && pages.length <= 8, `pages: ${pages.length}`);
  for (const p of pages) {
    assert.ok(words(p) <= 300 + 60, `page too long: ${words(p)}`);
    assert.match(p, /[.!?…“”"»]$/);
  }
});

test('no word is lost or duplicated', () => {
  assert.equal(paginate(BOOK).map(words).reduce((a, b) => a + b, 0), words(BOOK));
});

test('round trip: splitting a page gives the same sentences and line starts as the book', () => {
  const whole = sentences(BOOK).map(p => p.text);
  const fromPages = paginate(BOOK).flatMap(pg => sentences(pg));
  assert.deepEqual(fromPages.map(p => p.text), whole);
  // headings stay on their own line inside a page
  const heading = fromPages.find(p => p.text === '2. Die Regeln des Archivs');
  assert.equal(heading?.para, true);
});

test('run-on text without full stops is cut by words', () => {
  const pages = paginate('wort '.repeat(1000));
  assert.deepEqual(pages.map(words), [300, 300, 300, 100]);
});

test('short text is one page; empty text no page', () => {
  assert.deepEqual(paginate('Ein Satz. Noch einer.'), ['Ein Satz. Noch einer.']);
  assert.deepEqual(paginate(''), []);
});
