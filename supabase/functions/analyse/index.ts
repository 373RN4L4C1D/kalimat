// POST { title, text } -> LibraryText (same shape as the bundled library).
// Splits the text into chunks of sentences, analyses them in parallel with Claude
// through a forced tool call (strict JSON), then checks and links the result.
import { APP_SECRET } from '../_shared/secret.ts';
import { type Piece, sentences as splitSentences } from '../_shared/sentences.ts';

const MODEL = 'claude-haiku-5-5';
const MAX_CHARS = 4000;
const CHUNK_WORDS = 60;
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'content-type, x-app-secret',
};

const TOKEN = {
  type: 'object',
  properties: {
    t: { type: 'string', description: 'exact surface form as in the sentence, punctuation as its own token' },
    pos: { enum: ['NOUN', 'VERB', 'ADJ', 'ADV', 'DET', 'PRON', 'PREP', 'CONJ', 'NUM', 'PART', 'NAME', 'INTJ', 'PUNCT'] },
    lemma: { type: 'string', description: 'REQUIRED dictionary form (Kinder -> Kind, ging -> gehen, im -> in); for a separable particle the full verb (an -> anfangen); for articles "der" or "ein"' },
    ar: { type: 'string', description: 'Modern Standard Arabic meaning in THIS context; for haben/sein used as Perfekt auxiliary: "فعل مساعد للماضي (لا يُترجم وحده)"' },
    parts: {
      type: 'array', description: 'word split into prefix/stem/ending; must join exactly to t; compounds = several stems',
      items: { type: 'object', properties: { s: { type: 'string' }, role: { enum: ['prefix', 'stem', 'ending'] } }, required: ['s', 'role'] },
    },
    gender: { enum: ['m', 'f', 'n'] },
    plural: { type: ['string', 'null'], description: 'nouns: plural form without article, null if none' },
    case: { enum: ['Nom', 'Akk', 'Dat', 'Gen'] },
    number: { enum: ['Sg', 'Pl'] },
    person: { type: 'string', description: 'finite verbs and personal pronouns: 1Sg 2Sg 3Sg 1Pl 2Pl 3Pl' },
    form: { enum: ['Präs', 'Prät', 'Part', 'Inf'] },
    sep: { type: 'boolean', description: 'true only for a separated verb particle (auf in "stehe ... auf")' },
    sepOf: { type: 'integer', description: 'for sep particles: index of the verb token in this sentence' },
    komp: { type: 'boolean' },
    sup: { type: 'boolean' },
    contraction: { type: 'array', items: { type: 'string' }, description: 'zum -> ["zu","dem"], im -> ["in","dem"]' },
    note: { type: 'string', description: 'one short grammar note in Arabic (max 20 words), German terms in Latin script' },
  },
  required: ['t', 'pos', 'lemma', 'ar'],
};

const TOOL = {
  name: 'analysis',
  description: 'Word-by-word analysis of German sentences for Arabic-speaking learners.',
  input_schema: {
    type: 'object',
    properties: {
      sentences: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            text: { type: 'string' },
            ar: { type: 'string', description: 'natural Modern Standard Arabic translation' },
            tokens: { type: 'array', items: TOKEN },
          },
          required: ['text', 'ar', 'tokens'],
        },
      },
    },
    required: ['sentences'],
  },
};

const SYSTEM = `You analyse German text for Arabic-speaking learners (A1-C1).
Rules:
- Return exactly one entry per numbered input line, in order, text unchanged (a heading or list item counts as one sentence). Never merge or split lines.
- Tokens in order; punctuation as separate PUNCT tokens; list numbers like "2." are NUM + PUNCT.
- Arabic meanings in Modern Standard Arabic and correct for THIS context (Bank = بنك or مقعد).
- Nouns always get gender, plural (null if none), case and number. Finite verbs get form and person; participles form "Part"; infinitives form "Inf".
- Articles/possessives (DET) get case, number and gender (singular).
- Separable verbs: the finite verb gets lemma = full verb; the particle gets sep=true, same lemma, sepOf = verb index.
- Contractions (zum, zur, im, am, beim, vom, ins, ans) are PREP with contraction.
- parts only when the word has a prefix, ending or is a compound; parts must join exactly to t.
- Notes: short, Arabic, useful for a learner (case reason, separable verb, Perfekt auxiliary, plural form).`;

function chunks(pieces: Piece[]): Piece[][] {
  const out: Piece[][] = [];
  let cur: Piece[] = [], words = 0;
  for (const s of pieces) {
    const w = s.text.split(' ').length;
    if (cur.length && words + w > CHUNK_WORDS) { out.push(cur); cur = []; words = 0; }
    cur.push(s); words += w;
  }
  if (cur.length) out.push(cur);
  return out;
}

/** One chunk: the model's sentences, aligned back to the input so text and line breaks stay exact. */
async function analyse(pieces: Piece[]): Promise<any[]> {
  const out = await ask(pieces.map(p => p.text));
  if (out.length !== pieces.length) return out.map((sent, k) => ({ ...sent, para: k === 0 && pieces[0].para }));
  return out.map((sent, k) => ({ ...sent, text: pieces[k].text, para: pieces[k].para }));
}

async function ask(sentences: string[]): Promise<any[]> {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'x-api-key': Deno.env.get('ANTHROPIC_API_KEY')!,
      'anthropic-version': '2023-06-01',
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: 16000,
      system: SYSTEM,
      tools: [TOOL],
      tool_choice: { type: 'tool', name: 'analysis' },
      messages: [{ role: 'user', content: sentences.map((s, k) => `[${k + 1}] ${s}`).join('\n') }],
    }),
  });
  if (!res.ok) throw new Error(`Claude API ${res.status}: ${await res.text()}`);
  const data = await res.json();
  const block = data.content.find((b: any) => b.type === 'tool_use');
  return block.input.sentences;
}

// Make the model output safe for the app: indexes, joins, links.
function clean(sent: any) {
  const tokens = (sent.tokens ?? []).map((t: any, i: number) => {
    const tok: any = { ...t, i };
    if (tok.parts && tok.parts.map((p: any) => p.s).join('') !== tok.t) delete tok.parts;
    if (tok.pos !== 'NOUN') { delete tok.plural; }
    if (!tok.lemma) tok.lemma = tok.t;
    return tok;
  });
  for (const tok of tokens) {
    if (tok.sep) {
      const verb = tokens[tok.sepOf] ?? tokens.find((o: any) => o !== tok && o.lemma === tok.lemma && o.pos === 'VERB');
      if (verb && verb !== tok) { tok.sepOf = verb.i; verb.sepPart = tok.i; } else { delete tok.sep; delete tok.sepOf; }
    } else delete tok.sepOf;
  }
  return sent.para ? { text: sent.text, ar: sent.ar, para: true, tokens } : { text: sent.text, ar: sent.ar, tokens };
}

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...CORS, 'content-type': 'application/json' } });

  if (req.headers.get('x-app-secret') !== APP_SECRET) return json({ error: 'unauthorised' }, 401);
  const { title, text } = await req.json().catch(() => ({}));
  if (typeof text !== 'string' || !text.trim()) return json({ error: 'empty text' }, 400);
  if (text.length > MAX_CHARS) return json({ error: `text longer than ${MAX_CHARS} characters` }, 413);

  try {
    const parts = await Promise.all(chunks(splitSentences(text)).map(analyse));
    const sentences = parts.flat().map(clean);
    return json({
      id: `own-${Date.now()}`,
      title: (title || sentences[0]?.text.slice(0, 40) || 'Text').trim(),
      titleAr: 'نصّي',
      level: 'A1',
      category: 'Eigene Texte',
      categoryAr: 'نصوصي',
      engine: MODEL,
      sentences,
    });
  } catch (e) {
    return json({ error: String(e) }, 502);
  }
});
