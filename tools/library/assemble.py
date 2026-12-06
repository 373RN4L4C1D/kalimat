#!/usr/bin/env python3
"""Library texts without the API: spaCy grammar (work/parsed.json) + the Arabic in ar/
-> library/texts/<id>.json in the app format. Reports every word or sentence without Arabic.

    python3 tools/library/assemble.py            # report only
    python3 tools/library/assemble.py --write    # write texts that are complete
"""
import json, re, sys
from collections import Counter
from pathlib import Path

HERE = Path(__file__).parent
AR, WORK, OUT = HERE / "ar", HERE / "work", HERE.parents[1] / "library" / "texts"
AUX_AR = "فعل مساعد للماضي (لا يُترجم وحده)"
PASSIVE_AR = "فعل مساعد للمبني للمجهول (لا يُترجم وحده)"


def rows(name):
    for line in (AR / name).read_text().splitlines():
        if line.strip() and not line.startswith("#"):
            yield [c.strip() for c in line.split("\t")]


NOUNS = {r[0]: r[1:] for r in rows("nouns.tsv")}                 # lemma -> gender, plural, ar
MEAN = {(r[0], "VERB"): r[1] for r in rows("verbs.tsv")}
for f in ("other.tsv", "names.tsv"):
    for r in rows(f): MEAN[(r[0], r[1])] = r[2]
FIX = {r[0]: (r[1], r[2] if len(r) > 2 else None) for r in rows("corrections.tsv")}

CASE_AR = {"Nom": "الرفع (Nominativ)", "Akk": "النصب (Akkusativ)", "Dat": "الجر (Dativ)", "Gen": "الإضافة (Genitiv)"}
GEN_AR = {"m": "مذكر (der)", "f": "مؤنث (die)", "n": "محايد (das)"}
NUM_AR = {"Sg": "مفرد", "Pl": "جمع"}
PERS_AR = {"1Sg": "أنا (ich)", "2Sg": "أنت (du)", "3Sg": "هو / هي (er / sie / es)",
           "1Pl": "نحن (wir)", "2Pl": "أنتم (ihr)", "3Pl": "هم (sie) أو حضرتك (Sie)"}
TENSE_AR = {"Präs": "المضارع (Präsens)", "Prät": "الماضي البسيط (Präteritum)"}
MODALS = {"möchten", "müssen", "sollen", "können", "dürfen", "wollen", "mögen"}
PREP_CASE = {"mit": "Dat", "zu": "Dat", "seit": "Dat", "bei": "Dat", "von": "Dat", "aus": "Dat", "nach": "Dat",
             "gegenüber": "Dat", "außer": "Dat", "um": "Akk", "bis": "Akk", "für": "Akk", "durch": "Akk",
             "ohne": "Akk", "gegen": "Akk", "per": "Akk", "wegen": "Gen", "innerhalb": "Gen",
             "an": "W", "in": "W", "auf": "W", "über": "W", "unter": "W", "vor": "W", "hinter": "W",
             "neben": "W", "zwischen": "W"}


def lookup(tok):
    """Arabic + noun data for a token; None if the lexicon lacks it."""
    lemma, pos = tok["lemma"], tok["pos"]
    if pos == "NOUN" and lemma in NOUNS:
        g, pl, ar = NOUNS[lemma]
        if g != "-": tok["gender"] = g
        tok["plural"] = None if pl == "-" else pl
        return ar
    if (lemma, pos) in MEAN: return MEAN[(lemma, pos)]
    for p in ("ADV", "ADJ", "PART", "PREP", "CONJ", "PRON", "DET", "VERB", "INTJ", "NUM", "NAME"):
        if (lemma, p) in MEAN: return MEAN[(lemma, p)]
    if lemma in NOUNS and pos in ("NAME", "NOUN"):
        tok["pos"] = "NOUN"; return lookup(tok)
    return None


def note(tok, sent):
    pos, lem = tok["pos"], tok["lemma"]
    if tok.get("contraction"):
        p, a = tok["contraction"]
        return f"اختصار: {tok['t'].lower()} = {p} + {a}."
    if pos == "NOUN" and tok.get("gender") and tok.get("case"):
        pl = f"الجمع: die {tok['plural']}." if tok.get("plural") else "لا يُجمع عادةً."
        return f"اسم {GEN_AR[tok['gender']]}، {NUM_AR.get(tok.get('number'), 'مفرد')}، في حالة {CASE_AR[tok['case']]}. {pl}"
    if pos == "VERB":
        form = tok.get("form")
        if form == "Part": return f"اسم المفعول (Partizip II) من {lem}، يكوّن مع haben أو sein الماضي التام (Perfekt)."
        if form == "Inf": return "المصدر (Infinitiv)."
        if form in TENSE_AR and tok.get("person"):
            n = f"فعل في {TENSE_AR[form]}، الضمير: {PERS_AR.get(tok['person'], tok['person'])}. المصدر: {lem}."
            if "sepPart" in tok: n += " فعل منفصل: بادئته في آخر الجملة."
            if lem in MODALS: n += " فعل مساعد: الفعل الأساسي في آخر الجملة بصيغة المصدر."
            if tok.get("aux") == "perfect": n += " هنا فعل مساعد للماضي التام (Perfekt)."
            if tok.get("aux") == "passive": n += " هنا فعل مساعد للمبني للمجهول (Passiv)."
            return n
    if pos == "PART" and tok.get("sep"):
        return f"بادئة الفعل المنفصل «{lem}»: تنفصل عن الفعل وتأتي في آخر الجملة."
    if pos == "DET" and tok.get("case"):
        kind = {"der": "أداة التعريف", "ein": "أداة النكرة", "kein": "أداة النفي"}.get(lem, "محدِّد")
        g = GEN_AR[tok["gender"]] + "، " if tok.get("gender") and tok.get("number") != "Pl" else ""
        return f"{kind}، {g}{NUM_AR.get(tok.get('number'), '')}، في حالة {CASE_AR[tok['case']]}."
    if pos == "PREP" and lem in PREP_CASE:
        c = PREP_CASE[lem]
        return ("حرف جر: الجر (Dativ) للمكان، والنصب (Akkusativ) للاتجاه." if c == "W"
                else f"حرف جر يأتي بعده {CASE_AR[c]}.")
    if pos == "ADJ" and tok.get("komp"): return "صفة في صيغة المقارنة (Komparativ)."
    if pos == "ADJ" and tok.get("sup"): return "صفة في صيغة التفضيل (Superlativ)."
    return None


def normalise(tok, prev):
    lemma, pos = tok["lemma"], tok["pos"]
    if pos not in ("NOUN", "NAME"): lemma = lemma.lower()
    if tok["t"] == "Sie" and prev is not None and prev not in "„“\"(:": lemma = "Sie"
    if tok["t"] in ("Morgen", "Abend", "Mittag", "Nachmittag") and prev is not None:  # "gestern Morgen": noun
        lemma, pos = tok["t"], "NOUN"
    fix = FIX.get(tok["lemma"]) or FIX.get(lemma)
    if fix:
        lemma, pos = fix[0], fix[1] or pos
    tok["lemma"], tok["pos"] = lemma, pos


def load_translations(tid):
    f = AR / "texts" / f"{tid}.tsv"
    if not f.exists(): return {}
    out = {}
    for r in rows(f"texts/{tid}.tsv"):
        over = {}
        for item in filter(None, (r[2] if len(r) > 2 else "").split(";")):
            w, a = item.split("=", 1); over[w.strip()] = a.strip()
        out[int(r[0])] = (r[1], over)
    return out


def main():
    write = "--write" in sys.argv
    texts = json.loads((WORK / "parsed.json").read_text())
    missing, report = Counter(), []
    for text in texts:
        meta, tid = text["meta"], text["meta"]["id"]
        tr, n, gaps, pages = load_translations(tid), 0, 0, []
        for page in text["pages"]:
            out = []
            for s in page:
                n += 1
                ar, over = tr.get(n, ("", {}))
                if not ar: gaps += 1
                toks = s["tokens"]
                for k, tok in enumerate(toks):
                    if tok["pos"] == "PUNCT": continue
                    normalise(tok, toks[k - 1]["t"] if k else None)
                for tok in toks:  # separable verbs: both parts share the verb's full infinitive
                    if tok.get("sep") and "sepOf" in tok: toks[tok["sepOf"]]["lemma"] = tok["lemma"]
                for tok in toks:
                    if tok["pos"] == "PUNCT": continue
                    a = over.get(tok["t"]) or lookup(tok)
                    if tok.get("aux") and tok["t"] not in over:
                        a = AUX_AR if tok["aux"] == "perfect" else PASSIVE_AR
                    if not a: missing[(tok["lemma"], tok["pos"])] += 1; a = ""
                    tok["ar"] = a
                for tok in toks:
                    if tok["pos"] != "PUNCT" and (x := note(tok, toks)): tok["note"] = x
                for tok in toks: tok.pop("aux", None)
                sent = {"text": s["text"], "ar": ar, "tokens": toks}
                if s.get("para"): sent["para"] = True
                out.append(sent)
            pages.append(out)
        report.append(f"{tid}: {n} sentences, {gaps} without translation")
        if write and gaps == 0:
            OUT.mkdir(parents=True, exist_ok=True)
            doc = {**meta, "hash": text["hash"], "words": text["words"], "engine": "spacy+claude", "pages": pages}
            (OUT / f"{tid}.json").write_text(json.dumps(doc, ensure_ascii=False))
    print("\n".join(report))
    if missing:
        print(f"\n{len(missing)} lemmas without Arabic:")
        print(" ".join(f"{l}/{p}({c})" for (l, p), c in missing.most_common()))


if __name__ == "__main__":
    main()
