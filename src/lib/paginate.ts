// Long text -> pages of whole sentences. Pure: no Expo or React Native imports, so it runs in tests.
import { sentences } from '../../supabase/functions/_shared/sentences.ts';

export const WORDS_PER_PAGE = 300;

const countWords = (s: string) => s.split(/\s+/).filter(Boolean).length;

/** Pages of about `size` words, cut at sentence ends; line breaks inside a page are kept. */
export function paginate(text: string, size = WORDS_PER_PAGE): string[] {
  const pages: string[] = [];
  let lines: string[] = [], n = 0;
  for (const { text: s, para } of sentences(text)) {
    const w = countWords(s);
    if (n > 0 && n + w > size) { pages.push(lines.join('\n\n')); lines = []; n = 0; }
    if (para || !lines.length) lines.push(s); else lines[lines.length - 1] += ` ${s}`;
    n += w;
  }
  if (lines.length) pages.push(lines.join('\n\n'));
  // a run-on "sentence" longer than two pages (lists, tables) is cut by words
  return pages.flatMap(pg => {
    const words = pg.split(' ');
    if (words.length <= size * 2) return [pg];
    const out: string[] = [];
    for (let i = 0; i < words.length; i += size) out.push(words.slice(i, i + size).join(' '));
    return out;
  });
}

