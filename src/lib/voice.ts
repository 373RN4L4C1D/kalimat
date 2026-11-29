// Picks the German voice to speak with. Pure (type import only), so it runs in tests.
import type { Voice } from 'expo-speech';

const isGerman = (v: Voice) => /^(de|deu|ger)([-_]|$)/i.test(v.language);

/** Best German voice: Germany before Austria/Switzerland, enhanced before default, offline before network. */
export function pickGermanVoice(voices: Voice[]): Voice | null {
  const score = (v: Voice) =>
    (/^(de|deu)[-_](de|deu)$/i.test(v.language) ? 4 : 0) +
    (v.quality === 'Enhanced' ? 2 : 0) +
    (/network/i.test(v.identifier) ? 0 : 1);
  return voices.filter(isGerman).sort((a, b) => score(b) - score(a))[0] ?? null;
}
