// German text -> sentences, used by the app (book pages) and the analyse function alike.
// Line structure is kept: headings and list items stay on their own line even without a full stop.
// Abbreviations (z. B., Dr., usw.), numbers ("3. Mai", "2. Wer …") and lowercase continuations
// never end a sentence.

export type Piece = { text: string; para: boolean }; // para: starts a new line in the source

const ABBR = new Set([
  'abs', 'abschn', 'anm', 'art', 'bd', 'bsp', 'bspw', 'bzgl', 'bzw', 'ca', 'chr', 'dgl', 'dr', 'ebd', 'etc', 'evtl',
  'ff', 'fr', 'geb', 'gegr', 'gem', 'gest', 'ggf', 'ggü', 'hl', 'hr', 'hrsg', 'inkl', 'jh', 'jhd', 'jr', 'kap', 'max',
  'mind', 'min', 'mio', 'mrd', 'nr', 'o.ä', 'prof', 'rd', 's.o', 's.u', 'sog', 'st', 'std', 'str', 'tel', 'u.a', 'usw',
  'vgl', 'z.b', 'z.t', 'zb', 'zit', 'zzgl', 'jan', 'feb', 'febr', 'apr', 'aug', 'sep', 'sept', 'okt', 'nov', 'dez',
]);

const END = /[.!?…]+["“”»«'’)\]]*(?=\s|$)/g;
const LIST_ITEM = /^([-–•*]|\d+[.)]|[a-z][.)])\s/;

/** Source lines: blank lines always break; a single line break only where it is not a mere wrap. */
function lines(text: string): string[] {
  const out: string[] = [];
  for (const block of text.replace(/\r\n?/g, '\n').split(/\n\s*\n/)) {
    let cur = '';
    for (const raw of block.split('\n')) {
      const line = raw.replace(/[ \t ]+/g, ' ').trim();
      if (!line) continue;
      const isBreak = cur && (/[.!?:…"”»]$/.test(cur) || cur.length < 60 || LIST_ITEM.test(line));
      if (isBreak) { out.push(cur); cur = line; } else cur = cur ? `${cur} ${line}` : line;
    }
    if (cur) out.push(cur);
  }
  return out;
}

function endsSentence(line: string, start: number, at: number, mark: string, next: string): boolean {
  if (!next) return true;
  if (/^[a-zäöüß,;]/.test(next)) return false;           // "etc. und", "… weiter"
  if (mark[0] !== '.' || mark.startsWith('..')) return true;
  const word = (/(\S+)$/.exec(line.slice(start, at))?.[1] ?? '').replace(/^[(„"«'‚]+/, '');
  if (/^\d+$/.test(word)) return false;                   // "3. Mai", "1. Kapitel"
  if (/^[A-Za-zÄÖÜäöü]$/.test(word)) return false;        // "z. B.", "u. a."
  return !ABBR.has(word.toLowerCase());
}

export function sentences(text: string): Piece[] {
  const out: Piece[] = [];
  for (const line of lines(text)) {
    let start = 0, para = true;
    for (const m of line.matchAll(END)) {
      const end = m.index! + m[0].length;
      if (!endsSentence(line, start, m.index!, m[0], line.slice(end).trimStart())) continue;
      const s = line.slice(start, end).trim();
      if (s) { out.push({ text: s, para }); para = false; }
      start = end;
    }
    const rest = line.slice(start).trim();
    if (rest) out.push({ text: rest, para });
  }
  return out;
}
