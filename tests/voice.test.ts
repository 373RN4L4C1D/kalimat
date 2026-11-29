import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pickGermanVoice } from '../src/lib/voice.ts';

const v = (identifier: string, language: string, quality = 'Default') => ({ identifier, name: identifier, language, quality }) as any;

test('no German voice -> null (English default must not be used as German)', () => {
  assert.equal(pickGermanVoice([v('en-us-x-sfg-local', 'en-US'), v('pt-pt-x-jfb-local', 'pt-PT')]), null);
  assert.equal(pickGermanVoice([]), null);
});

test('German Germany, offline, enhanced is preferred', () => {
  const voices = [
    v('en-us-x-sfg-local', 'en-US', 'Enhanced'),
    v('de-at-x-aaa-local', 'de-AT', 'Enhanced'),
    v('de-de-x-nfh-network', 'de-DE', 'Enhanced'),
    v('de-de-x-deb-local', 'de-DE', 'Default'),
    v('de-de-x-dea-local', 'de-DE', 'Enhanced'),
  ];
  assert.equal(pickGermanVoice(voices)?.identifier, 'de-de-x-dea-local');
});

test('language codes with underscore and Austrian-only phones', () => {
  assert.equal(pickGermanVoice([v('SMTde_DE_f00', 'de_DE')])?.identifier, 'SMTde_DE_f00');
  assert.equal(pickGermanVoice([v('de-at-x-aaa-local', 'de-AT')])?.identifier, 'de-at-x-aaa-local');
  assert.equal(pickGermanVoice([v('SMTl00', 'deu-DEU'), v('SMTx', 'eng-USA')])?.identifier, 'SMTl00');
  assert.equal(pickGermanVoice([v('dan', 'da-DK')]), null); // 'da' must not match
});
