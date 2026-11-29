import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sentences } from '../supabase/functions/_shared/sentences.ts';

const texts = (t: string) => sentences(t).map(p => p.text);

test('heading without full stop stays its own line', () => {
  const p = sentences('1. Das Zerrbild der Macht: Eine Analyse der Ur-Täuschung\nEs gibt eine Stille, die eintritt.');
  assert.deepEqual(p, [
    { text: '1. Das Zerrbild der Macht: Eine Analyse der Ur-Täuschung', para: true },
    { text: 'Es gibt eine Stille, die eintritt.', para: true },
  ]);
});

test('numbered paragraph is not cut after the number', () => {
  assert.deepEqual(texts('zu lesen. 2. Wer diesen Blick wagt, erkennt es.'), ['zu lesen.', '2. Wer diesen Blick wagt, erkennt es.']);
});

test('abbreviations, dates and lowercase continuations do not end a sentence', () => {
  assert.deepEqual(texts('Am 3. Mai kam Dr. Müller, z. B. mit Hund usw. und Katze. Er ging… weiter. Gut.'),
    ['Am 3. Mai kam Dr. Müller, z. B. mit Hund usw. und Katze.', 'Er ging… weiter.', 'Gut.']);
});

test('question, exclamation and quotes', () => {
  assert.deepEqual(texts('Wirklich? „Ja!“ sagte er. Das war’s.'), ['Wirklich?', '„Ja!“ sagte er.', 'Das war’s.']);
});

test('sentences of one line: only the first starts a line', () => {
  assert.deepEqual(sentences('Eins. Zwei. Drei.').map(p => p.para), [true, false, false]);
});

test('hard-wrapped line is joined, blank line and list items break', () => {
  const t = 'Dies ist ein hart umbrochener Satz, der über das Zeilenende hinaus\nweitergeht und erst hier endet.\n\n- Punkt eins\n- Punkt zwei';
  assert.deepEqual(texts(t), [
    'Dies ist ein hart umbrochener Satz, der über das Zeilenende hinaus weitergeht und erst hier endet.',
    '- Punkt eins', '- Punkt zwei',
  ]);
});

test('whitespace and CRLF are normalised, nothing is lost', () => {
  const t = 'Erster  Satz.\r\n\r\nZweiter Satz!';
  assert.deepEqual(texts(t), ['Erster Satz.', 'Zweiter Satz!']);
  assert.deepEqual(sentences(''), []);
});
