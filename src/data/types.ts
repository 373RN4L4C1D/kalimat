// Shape of the analysed texts in assets/library (built by tools/library/build.py).

export type Pos =
  | 'NOUN' | 'VERB' | 'ADJ' | 'ADV' | 'DET' | 'PRON' | 'PREP'
  | 'CONJ' | 'NUM' | 'PART' | 'NAME' | 'INTJ' | 'PUNCT';

export interface WordPart { s: string; role: 'prefix' | 'stem' | 'ending' }

export interface Token {
  i: number;                    // index in sentence
  t: string;                    // surface form as in the text
  pos: Pos;
  lemma?: string;               // dictionary form (anfangen for "fängt … an")
  ar?: string;                  // Arabic meaning in this context
  note?: string;                // short grammar note in Arabic
  parts?: WordPart[];           // coloured word parts
  gender?: 'm' | 'f' | 'n';
  plural?: string | null;       // nouns: plural form, null = no plural
  case?: 'Nom' | 'Akk' | 'Dat' | 'Gen';
  number?: 'Sg' | 'Pl';
  person?: string;              // '1Sg', '3Pl', …
  form?: 'Präs' | 'Prät' | 'Part' | 'Inf';
  sep?: boolean;                // separable verb particle
  sepOf?: number;               // particle -> index of its verb
  sepPart?: number;             // verb -> index of its particle
  komp?: boolean;
  sup?: boolean;
  contraction?: [string, string]; // zum -> ['zu', 'dem']
}

export interface Sentence { text: string; ar: string; para?: boolean; tokens: Token[] } // para: starts a new line

export interface LibraryText {
  id: string;
  title: string;
  titleAr: string;
  level: 'A1' | 'A2' | 'B1' | 'B2' | 'C1';
  category: string;
  categoryAr: string;
  engine: string;
  sentences: Sentence[];
}

export type LibraryIndexEntry = Omit<LibraryText, 'engine' | 'sentences'> & { words: number };
