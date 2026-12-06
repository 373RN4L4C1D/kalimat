// POST { title, text } -> LibraryText (same shape as the bundled library).
// Splits the text into chunks of sentences, analyses them in parallel with Claude
// (structured JSON output against SCHEMA), then checks and links the result.
import { caller, CORS_HEADERS } from '../_shared/secret.ts';
import { refund, useQuota } from '../_shared/quota.ts';
import { analyseText } from '../_shared/analyseText.ts';

const MODEL = 'claude-haiku-5-5'; // only for texts users add; the library is analysed offline
const MAX_CHARS = 4000;
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': CORS_HEADERS,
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
      items: { type: 'object', properties: { s: { type: 'string' }, role: { enum: ['prefix', 'stem', 'ending'] } }, required: ['s', 'role'], additionalProperties: false },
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
  additionalProperties: false,
};

const SCHEMA = {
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
        additionalProperties: false,
      },
    },
  },
  required: ['sentences'],
  additionalProperties: false,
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

/** Raw JSON answer of the model; shape is checked in analyseText. */
async function ask(sentences: string[]): Promise<unknown> {
  for (let attempt = 0; ; attempt++) {
    const res = await call(sentences);
    // too many requests at once (429) or overloaded (529): wait and try again
    if ((res.status === 429 || res.status === 529) && attempt < 5) {
      const wait = Number(res.headers.get('retry-after')) || 2 ** attempt;
      await res.body?.cancel();
      await new Promise(r => setTimeout(r, Math.min(wait, 20) * 1000 + Math.random() * 1000));
      continue;
    }
    if (!res.ok) throw new Error(`Claude API ${res.status}: ${await res.text()}`);
    const data = await res.json();
    const block = data.content?.find((b: any) => b.type === 'tool_use' || b.type === 'text');
    return block?.type === 'tool_use' ? block.input : block?.text ?? null; // shape checked in analyseText
  }
}

function call(sentences: string[]) {
  return fetch('https://api.anthropic.com/v1/messages', {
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
      // Haiku: forced tool call; models that reject tool_choice (Sonnet 5.5): structured output
      ...(MODEL.includes('haiku')
        ? { tools: [{ name: 'analysis', description: 'The analysed sentences', input_schema: SCHEMA }],
            tool_choice: { type: 'tool', name: 'analysis' } }
        : { output_config: { format: { type: 'json_schema', schema: SCHEMA } } }),
      messages: [{ role: 'user', content: `${sentences.length} lines, return exactly ${sentences.length} sentences:\n` + sentences.map((s, k) => `[${k + 1}] ${s}`).join('\n') }],
    }),
  });
}

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...CORS, 'content-type': 'application/json' } });

  const who = await caller(req);
  if (!who) return json({ error: 'unauthorised' }, 401);
  const { title, text } = await req.json().catch(() => ({}));
  if (typeof text !== 'string' || !text.trim()) return json({ error: 'empty text' }, 400);
  if (text.length > MAX_CHARS) return json({ error: `text longer than ${MAX_CHARS} characters` }, 413);

  const id = who.kind === 'user' ? who.id : 'ci';
  if (!(await useQuota(id, text.length))) return json({ error: 'daily limit reached', code: 'quota' }, 429);
  try {
    const sentences = await analyseText(text, ask);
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
    await refund(id, text.length).catch(() => {});
    return json({ error: String(e) }, 502);
  }
});
