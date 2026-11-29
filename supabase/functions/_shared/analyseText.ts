// Text -> analysed sentences. The model only analyses; sentence boundaries and line breaks come from
// our own splitter and are never taken from the model. `ask` is injected so this runs in tests.
import { type Piece, sentences as splitSentences } from './sentences.ts';

export type Ask = (sentences: string[]) => Promise<unknown>;

const CHUNK_WORDS = 60;

export function chunks(pieces: Piece[], max = CHUNK_WORDS): Piece[][] {
  const out: Piece[][] = [];
  let cur: Piece[] = [], words = 0;
  for (const p of pieces) {
    const w = p.text.split(' ').length;
    if (cur.length && words + w > max) { out.push(cur); cur = []; words = 0; }
    cur.push(p); words += w;
  }
  if (cur.length) out.push(cur);
  return out;
}

/** The model's list of sentences, also when it arrives as a JSON string; null if unusable. */
export function asList(raw: unknown): any[] | null {
  let v = raw;
  if (typeof v === 'string') { try { v = JSON.parse(v); } catch { return null; } }
  if (v && typeof v === 'object' && !Array.isArray(v) && 'sentences' in v) return asList((v as any).sentences);
  return Array.isArray(v) && v.every(s => s && typeof s === 'object' && Array.isArray(s.tokens)) ? v : null;
}

/** Several model sentences for one input sentence -> one (tokens and translations joined). */
function merge(list: any[]) {
  return { ar: list.map(s => s.ar ?? '').filter(Boolean).join(' '), tokens: list.flatMap(s => s.tokens) };
}

/** One chunk, aligned 1:1 to the input: if the model merges or splits, each sentence is asked alone. */
async function analyseChunk(pieces: Piece[], ask: Ask) {
  let list = asList(await ask(pieces.map(p => p.text)));
  if (!list || list.length !== pieces.length) {
    list = await Promise.all(pieces.map(async p => {
      const one = asList(await ask([p.text])) ?? asList(await ask([p.text]));
      if (!one || !one.length) throw new Error('analysis returned no usable result');
      return merge(one);
    }));
  }
  return pieces.map((p, k) => ({ ...list![k], text: p.text, para: p.para }));
}

/** Make the model output safe for the app: indexes, joins, links. */
export function clean(sent: any) {
  const tokens = (sent.tokens ?? []).map((t: any, i: number) => {
    const tok: any = { ...t, i };
    if (tok.parts && tok.parts.map((p: any) => p.s).join('') !== tok.t) delete tok.parts;
    if (tok.pos !== 'NOUN') delete tok.plural;
    if (!tok.lemma) tok.lemma = tok.t;
    return tok;
  });
  for (const tok of tokens) {
    if (tok.sep) {
      const verb = tokens[tok.sepOf] ?? tokens.find((o: any) => o !== tok && o.lemma === tok.lemma && o.pos === 'VERB');
      if (verb && verb !== tok) { tok.sepOf = verb.i; verb.sepPart = tok.i; } else { delete tok.sep; delete tok.sepOf; }
    } else delete tok.sepOf;
  }
  const out: any = { text: sent.text, ar: sent.ar ?? '', tokens };
  if (sent.para) out.para = true;
  return out;
}

export async function analyseText(text: string, ask: Ask) {
  const parts = await Promise.all(chunks(splitSentences(text)).map(c => analyseChunk(c, ask)));
  return parts.flat().map(clean);
}
