import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyseText, asList, clean } from '../supabase/functions/_shared/analyseText.ts';

// Fake model: one analysed sentence per input line, words as tokens.
const sent = (s: string) => ({ text: s, ar: `ar:${s}`, tokens: s.split(' ').map(t => ({ t, pos: 'NOUN', lemma: t, ar: 'x' })) });
const good = async (lines: string[]) => ({ sentences: lines.map(sent) });

const TEXT = '1. Das Zerrbild der Macht\nEs gibt eine Stille. Sie bleibt.\n\n2. Wer diesen Blick wagt, erkennt es.';
const EXPECTED = [
  { text: '1. Das Zerrbild der Macht', para: true },
  { text: 'Es gibt eine Stille.', para: true },
  { text: 'Sie bleibt.', para: undefined },
  { text: '2. Wer diesen Blick wagt, erkennt es.', para: true },
];
const shape = (out: any[]) => out.map(s => ({ text: s.text, para: s.para }));

test('one sentence per input line, line starts marked', async () => {
  assert.deepEqual(shape(await analyseText(TEXT, good)), EXPECTED);
});

test('regression: model merges everything into one sentence -> still one per line', async () => {
  let calls = 0;
  const merging = async (lines: string[]) => {
    calls++;
    return lines.length > 1 ? { sentences: [sent(lines.join(' '))] } : { sentences: lines.map(sent) };
  };
  const out = await analyseText(TEXT, merging);
  assert.deepEqual(shape(out), EXPECTED);
  assert.equal(out[1].ar, 'ar:Es gibt eine Stille.');
  assert.equal(calls, 1 + 4); // one chunk, then each sentence alone
});

test('regression: list returned as a JSON string (out.map is not a function)', async () => {
  const stringy = async (lines: string[]) => ({ sentences: JSON.stringify(lines.map(sent)) });
  assert.deepEqual(shape(await analyseText(TEXT, stringy)), EXPECTED);
});

test('model splits one sentence in two -> merged back', async () => {
  const splitting = async (lines: string[]) =>
    ({ sentences: lines.flatMap(l => { const w = l.split(' '); return [sent(w.slice(0, 2).join(' ')), sent(w.slice(2).join(' '))]; }) });
  const out = await analyseText('Ich gehe heute nach Hause.', splitting);
  assert.equal(out.length, 1);
  assert.equal(out[0].text, 'Ich gehe heute nach Hause.');
  assert.deepEqual(out[0].tokens.map((t: any) => t.i), [0, 1, 2, 3, 4]);
});

test('unusable answer is retried once, then fails loudly', async () => {
  let n = 0;
  const flaky = async (lines: string[]) => (n++ < 2 ? null : good(lines));
  assert.equal((await analyseText('Ein Satz.', flaky)).length, 1);
  await assert.rejects(analyseText('Ein Satz.', async () => null), /no usable result/);
});

test('long text is analysed in chunks, order kept', async () => {
  const text = Array.from({ length: 30 }, (_, i) => `Satz Nummer ${i} ist hier zu Ende.`).join(' ');
  const out = await analyseText(text, good);
  assert.equal(out.length, 30);
  assert.equal(out[29].text, 'Satz Nummer 29 ist hier zu Ende.');
});

test('asList accepts arrays, objects and JSON strings; rejects junk', () => {
  const list = [sent('a')];
  assert.deepEqual(asList(list), list);
  assert.deepEqual(asList({ sentences: list }), list);
  assert.deepEqual(asList(JSON.stringify({ sentences: list })), list);
  assert.equal(asList('kein json'), null);
  assert.equal(asList([{ text: 'ohne tokens' }]), null);
  assert.equal(asList(null), null);
});

test('clean: indexes, separable verb links, broken parts dropped, lemma fallback', () => {
  const s = clean({
    text: 'Ich rufe an.', ar: 'أتصل', tokens: [
      { t: 'Ich', pos: 'PRON' },
      { t: 'rufe', pos: 'VERB', lemma: 'anrufen', parts: [{ s: 'ruf', role: 'stem' }, { s: 'x', role: 'ending' }] },
      { t: 'an', pos: 'PART', lemma: 'anrufen', sep: true, sepOf: 9 },
      { t: '.', pos: 'PUNCT', plural: 'x' },
    ],
  });
  assert.deepEqual(s.tokens.map((t: any) => t.i), [0, 1, 2, 3]);
  assert.equal(s.tokens[0].lemma, 'Ich');
  assert.equal(s.tokens[1].parts, undefined);
  assert.equal(s.tokens[2].sepOf, 1);
  assert.equal(s.tokens[1].sepPart, 2);
  assert.equal(s.tokens[3].plural, undefined);
  assert.equal('para' in s, false);
});
