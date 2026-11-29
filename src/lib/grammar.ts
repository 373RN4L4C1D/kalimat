import type { Pos, Token } from '@/data/types';
import { ARTICLE } from '@/theme';

export const POS_AR: Record<Pos, string> = {
  NOUN: 'اسم', VERB: 'فعل', ADJ: 'صفة', ADV: 'ظرف', DET: 'أداة', PRON: 'ضمير',
  PREP: 'حرف جر', CONJ: 'حرف عطف', NUM: 'عدد', PART: 'أداة', NAME: 'اسم علم',
  INTJ: 'تعبير', PUNCT: '',
};

export const GENDER_AR = { m: 'مذكر', f: 'مؤنث', n: 'محايد' } as const;

export const CASE_AR = {
  Nom: 'الرفع · Nominativ', Akk: 'النصب · Akkusativ', Dat: 'الجر · Dativ', Gen: 'الإضافة · Genitiv',
} as const;

export const FORM_AR = {
  Präs: 'المضارع · Präsens', Prät: 'الماضي · Präteritum',
  Part: 'اسم المفعول · Partizip II', Inf: 'المصدر · Infinitiv',
} as const;

export const PERSON_AR: Record<string, string> = {
  '1Sg': 'ich · أنا', '2Sg': 'du · أنت', '3Sg': 'er / sie / es · هو / هي',
  '1Pl': 'wir · نحن', '2Pl': 'ihr · أنتم', '3Pl': 'sie / Sie · هم / حضرتك',
};

/** Dictionary form to show: "die Wohnung", "aufstehen". */
export function headword(t: Token): string {
  if (t.pos === 'NOUN' && t.gender) return `${ARTICLE[t.gender]} ${t.lemma}`;
  return t.lemma ?? t.t;
}

/** Gender that colours this word (nouns and the definite article). */
export function genderOf(t: Token): 'm' | 'f' | 'n' | undefined {
  if (t.pos === 'NOUN') return t.gender;
  if (t.pos === 'DET' && t.lemma === 'der' && t.number === 'Sg') return t.gender;
  return undefined;
}
