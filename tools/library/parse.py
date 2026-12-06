#!/usr/bin/env python3
"""Grammar of the library texts with spaCy (de_core_news_lg), no generative AI.

work/pages.json -> work/parsed.json (tokens with lemma, POS, case, gender, number,
person, tense, separable verbs, contractions) + work/lemmas.tsv (every lemma that needs
an Arabic meaning, with its count).
"""
import json, sys
from collections import Counter
from pathlib import Path
import spacy

WORK = Path(__file__).parent / "work"
nlp = spacy.load("de_core_news_lg")

POS = {"NOUN": "NOUN", "PROPN": "NAME", "VERB": "VERB", "AUX": "VERB", "ADJ": "ADJ", "ADV": "ADV",
       "DET": "DET", "PRON": "PRON", "ADP": "PREP", "CCONJ": "CONJ", "SCONJ": "CONJ", "NUM": "NUM",
       "PART": "PART", "INTJ": "INTJ", "PUNCT": "PUNCT", "X": "NAME", "SYM": "PUNCT", "SPACE": "PUNCT"}
CASE = {"Nom": "Nom", "Acc": "Akk", "Dat": "Dat", "Gen": "Gen"}
GEN = {"Masc": "m", "Fem": "f", "Neut": "n"}
NUM = {"Sing": "Sg", "Plur": "Pl"}
# particles that really make a separable verb (spaCy also marks "zusammen", "da", "kalt" …)
SEP_OK = {"ab", "an", "auf", "aus", "bei", "ein", "fest", "fort", "her", "herum", "hin", "hinaus", "hinein",
          "fern", "los", "mit", "nach", "statt", "teil", "um", "vor", "vorbei", "weg", "weiter", "zu", "zurück"}
CONTRACTION = {"am": ["an", "dem"], "im": ["in", "dem"], "zum": ["zu", "dem"], "zur": ["zu", "der"],
               "beim": ["bei", "dem"], "vom": ["von", "dem"], "ins": ["in", "das"], "ans": ["an", "das"],
               "aufs": ["auf", "das"], "durchs": ["durch", "das"], "fürs": ["für", "das"], "ums": ["um", "das"]}


def token(t):
    m = t.morph.to_dict()
    pos = POS.get(t.pos_, "PART")
    if t.tag_ in ("PPOSAT", "PIAT", "PDAT", "PWAT"): pos = "DET"     # mein, jeder, dieser, welcher
    if t.tag_ == "PTKVZ": pos = "PART" if t.text.lower() in SEP_OK else ("ADJ" if t.pos_ == "ADJ" else "ADV")
    if t.tag_ == "ADJD" and t.pos_ in ("ADV", "ADJ"): pos = "ADJ"      # predicative: "ist groß"
    if t.tag_ == "PTKNEG": pos = "PART"
    lemma = t.lemma_ if t.lemma_ not in ("--", "") else t.text
    if t.text.lower().startswith("möcht"): lemma = "möchten"
    tok = {"t": t.text, "pos": pos, "lemma": lemma}
    if pos in ("NOUN", "NAME", "DET", "ADJ", "PRON"):
        if m.get("Case") in CASE: tok["case"] = CASE[m["Case"]]
        if m.get("Number") in NUM: tok["number"] = NUM[m["Number"]]
        if m.get("Gender") in GEN and pos != "NAME": tok["gender"] = GEN[m["Gender"]]
    if pos == "PRON" and m.get("Person"):
        tok["person"] = m["Person"] + NUM.get(m.get("Number"), "Sg")
    if pos == "VERB":
        vf = m.get("VerbForm")
        if vf == "Fin" and m.get("Mood") != "Imp":
            tok["form"] = {"Pres": "Präs", "Past": "Prät"}.get(m.get("Tense"), "Präs")
            if m.get("Person"): tok["person"] = m["Person"] + NUM.get(m.get("Number"), "Sg")
        elif vf == "Part": tok["form"] = "Part"
        elif vf == "Inf": tok["form"] = "Inf"
    if pos == "ADJ" and m.get("Degree") == "Cmp": tok["komp"] = True
    if pos == "ADJ" and m.get("Degree") == "Sup": tok["sup"] = True
    if t.tag_ == "APPRART" and t.text.lower() in CONTRACTION: tok["contraction"] = CONTRACTION[t.text.lower()]
    return tok


def sentence(text):
    doc = nlp(text)
    toks = [token(t) for t in doc]
    for t in doc:  # separable particle: "steht … auf" -> both lemma "aufstehen", linked
        if t.dep_ == "svp" and t.head.pos_ in ("VERB", "AUX") and t.text.lower() in SEP_OK:
            verb = toks[t.head.i]
            full = t.text.lower() + t.head.lemma_
            toks[t.i].update(pos="PART", lemma=full, sep=True, sepOf=t.head.i)
            verb.update(lemma=full, sepPart=t.i)
    for t in doc:  # haben/sein/werden + participle: auxiliary (Perfekt, Passiv), not the main verb
        if t.lemma_ in ("haben", "sein", "werden") and any(c.dep_ == "oc" and c.tag_.endswith("PP") for c in t.children):
            toks[t.i]["aux"] = "passive" if t.lemma_ == "werden" else "perfect"
    for i, tok in enumerate(toks): tok["i"] = i
    return toks


def main():
    texts = json.loads((WORK / "pages.json").read_text())
    lemmas = Counter()
    for k, text in enumerate(texts):
        for page in text["pages"]:
            for s in page:
                s["tokens"] = sentence(s["text"])
                for tok in s["tokens"]:
                    if tok["pos"] != "PUNCT":
                        key = (tok["lemma"], tok["pos"], tok.get("gender", "") if tok["pos"] == "NOUN" else "")
                        lemmas[key] += 1
        print(f"{k + 1}/{len(texts)} {text['meta']['id']}", file=sys.stderr)
    (WORK / "parsed.json").write_text(json.dumps(texts, ensure_ascii=False))
    rows = sorted(lemmas.items(), key=lambda kv: (kv[0][1], kv[0][0].lower()))
    (WORK / "lemmas.tsv").write_text("".join(f"{l}\t{p}\t{g}\t{n}\n" for (l, p, g), n in rows))
    print(f"{len(rows)} lemmas", file=sys.stderr)


if __name__ == "__main__":
    main()
