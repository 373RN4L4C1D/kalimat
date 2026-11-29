#!/usr/bin/env python3
"""Build assets/library/*.json from texts.py + lexicon.py and check every word.

    python3 tools/library/build.py      # exits 1 if any check fails
"""
import json, re, sys
from pathlib import Path
from lexicon import LEXICON
from texts import TEXTS

OUT = Path(__file__).resolve().parents[2] / "assets" / "library"
ENGINE = "lib-1"
PUNCT = set(".,!?")
CONTRACTIONS = {"zur": ("zu", "der"), "zum": ("zu", "dem"), "am": ("an", "dem"),
                "im": ("in", "dem"), "beim": ("bei", "dem"), "vom": ("von", "dem")}
PREP_CASE = {"um": "Akk", "mit": "Dat", "zu": "Dat", "seit": "Dat", "bei": "Dat", "von": "Dat",
             "bis": "Akk", "für": "Akk", "pro": "Akk", "an": "Wechsel", "in": "Wechsel"}
MODALS = {"möchten", "müssen", "sollen"}

CASE_AR = {"Nom": "الرفع (Nominativ)", "Akk": "النصب (Akkusativ)", "Dat": "الجر (Dativ)"}
GEN_AR = {"m": "مذكر (der)", "f": "مؤنث (die)", "n": "محايد (das)"}
NUM_AR = {"Sg": "مفرد", "Pl": "جمع"}
PERS_AR = {"1Sg": "أنا (ich)", "2Sg": "أنت (du)", "3Sg": "هو / هي (er / sie / es)",
           "1Pl": "نحن (wir)", "2Pl": "أنتم (ihr)", "3Pl": "هم (sie) أو حضرتك (Sie)"}
TENSE_AR = {"Präs": "المضارع (Präsens)", "Prät": "الماضي البسيط (Präteritum)"}
WECHSEL_AR = "الجر (Dativ) للمكان والزمان، والنصب (Akkusativ) للاتجاه"


def parse_parts(s):
    parts, i, buf = [], 0, ""
    def flush():
        nonlocal buf
        if buf: parts.append({"s": buf, "role": "stem"}); buf = ""
    while i < len(s):
        c = s[i]
        if c in "<[":
            flush(); j = s.index(">" if c == "<" else "]", i)
            parts.append({"s": s[i+1:j], "role": "prefix" if c == "<" else "ending"}); i = j + 1
        elif c == "|":
            flush(); i += 1
        else:
            buf += c; i += 1
    flush()
    return parts


def parse_feat(f):
    d = {}
    for code in filter(None, f.split(".")):
        if code in CASE_AR or code == "Gen": d["case"] = code
        elif code in NUM_AR: d["number"] = code
        elif code in GEN_AR: d["gender"] = code
        elif code in TENSE_AR or code in ("Part", "Inf"): d["form"] = code
        elif code in ("SEP", "Komp", "Sup"): d[code.lower()] = True
        elif m := re.fullmatch(r"([123])(Sg|Pl)([MFN]?)", code):
            d["person"] = m[1] + m[2]; d["number"] = m[2]
            if m[3]: d["gender"] = m[3].lower()
        else: raise ValueError(f"unknown feature {code!r}")
    return d


def parse_token(raw):
    raw, ar = (raw.split("@", 1) + [None])[:2]
    if "=" in raw:
        surf, rest = raw.split("=", 1); lemma, feat = (rest.split(":", 1) + [""])[:2]
    else:
        surf, feat = (raw.split(":", 1) + [""])[:2]; lemma = None
    parts = parse_parts(surf)
    t = "".join(p["s"] for p in parts)
    return t, parts, lemma or t, parse_feat(feat), ar


def note(tok, sent):
    pos, f, lem = tok["pos"], tok, tok["lemma"]
    if tok.get("contraction"):
        prep, art = tok["contraction"]
        return f"اختصار: {tok['t'].lower()} = {prep} + {art}. حرف جر يأتي بعده الجر (Dativ)."
    if pos == "NOUN":
        pl = f"الجمع: die {f['plural']}." if f.get("plural") else "لا يُجمع عادةً."
        return f"اسم {GEN_AR[f['gender']]}، {NUM_AR[f['number']]}، في حالة {CASE_AR[f['case']]}. {pl}"
    if pos == "VERB":
        form = f.get("form")
        if f.get("sep"):
            return f"بادئة الفعل المنفصل «{lem}»: تنفصل عن الفعل وتأتي في آخر الجملة."
        if form == "Part":
            return f"اسم المفعول (Partizip II) من {lem}، يكوّن مع haben أو sein الماضي التام (Perfekt)."
        if form == "Inf":
            return f"المصدر (Infinitiv)، يأتي في آخر الجملة."
        n = f"فعل في {TENSE_AR[form]}، الضمير: {PERS_AR[f['person']]}. المصدر: {lem}."
        if any(o.get("sepOf") == tok["i"] for o in sent):
            n += " فعل منفصل: بادئته في آخر الجملة."
        if lem in MODALS:
            n += " فعل مساعد: الفعل الأساسي يأتي في آخر الجملة بصيغة المصدر."
        if lem in ("haben", "sein") and any(o.get("form") == "Part" for o in sent):
            n += " هنا فعل مساعد للماضي التام (Perfekt)."
        return n
    if pos == "DET":
        kind = {"der": "أداة التعريف", "ein": "أداة النكرة", "jeder": "«كل»"}.get(lem, "ضمير ملكية")
        if lem == "ein_idiom" or "case" not in f:
            return "جزء من التعبير ein bisschen (قليلًا)."
        g = GEN_AR[f["gender"]] + "، " if f.get("gender") else ""
        return f"{kind}، {g}{NUM_AR[f['number']]}، في حالة {CASE_AR[f['case']]}."
    if pos == "ADJ":
        n = "صفة"
        if f.get("komp"): n += " في صيغة المقارنة (Komparativ)"
        if f.get("sup"): n += " في صيغة التفضيل (am … -sten)"
        if "case" in f:
            n += f"، تنتهي حسب الاسم: {GEN_AR[f['gender']]}، {CASE_AR[f['case']]}" if f.get("gender") \
                else f"، {CASE_AR[f['case']]}"
        return n + "."
    if pos == "PRON" and "case" in f:
        return f"ضمير، في حالة {CASE_AR[f['case']]}."
    if pos == "PREP":
        c = PREP_CASE[lem]
        return f"حرف جر يأتي بعده {WECHSEL_AR if c == 'Wechsel' else CASE_AR[c]}."
    return None


def build_sentence(src, ar):
    toks, sent = src.split(), []
    for raw in toks:
        if raw in PUNCT:
            sent.append({"i": len(sent), "t": raw, "pos": "PUNCT"}); continue
        t, parts, lemma, feat, ar_over = parse_token(raw)
        key = lemma if lemma in LEXICON else lemma.lower()
        if key not in LEXICON: raise KeyError(f"lemma {lemma!r} ({t}) missing from lexicon")
        e = LEXICON[key]
        tok = {"i": len(sent), "t": t, "lemma": key.split("_")[0], "pos": e[0], "ar": (ar_over or "").replace("_", " ") or e[1], **feat}
        if e[0] == "NOUN": tok["gender"], tok["plural"] = e[2], e[3]
        if len(parts) > 1 or parts[0]["role"] != "stem": tok["parts"] = parts
        if t.lower() in CONTRACTIONS and key != "am_sup": tok["contraction"] = CONTRACTIONS[t.lower()]
        sent.append(tok)
    for tok in sent:  # link separable particle -> its verb
        if tok.get("sep"):
            verb = next(o for o in sent if o["lemma"] == tok["lemma"] and o is not tok and "form" in o)
            tok["sepOf"] = verb["i"]; verb["sepPart"] = tok["i"]
    if any(o.get("form") == "Part" for o in sent):  # Perfekt: haben/sein only carry tense
        for tok in sent:
            if tok.get("lemma") in ("haben", "sein") and tok.get("form") in TENSE_AR:
                tok["ar"] = "فعل مساعد للماضي (لا يُترجم وحده)"
    for tok in sent:
        if tok["pos"] != "PUNCT" and (n := note(tok, sent)): tok["note"] = n
    text = "".join(("" if tok["t"] in PUNCT or k == 0 else " ") + tok["t"] for k, tok in enumerate(sent))
    return {"text": text, "ar": ar, "tokens": sent}


def check(text):
    errs = []
    for s in text["sentences"]:
        for tok in s["tokens"]:
            if tok["pos"] == "PUNCT": continue
            where = f"{text['id']}: «{tok['t']}» in «{s['text']}»"
            if "parts" in tok and "".join(p["s"] for p in tok["parts"]) != tok["t"]:
                errs.append(f"{where}: parts do not join")
            if not tok.get("ar"): errs.append(f"{where}: no Arabic meaning")
            if tok["pos"] == "NOUN":
                if not tok["t"][0].isupper(): errs.append(f"{where}: noun not capitalised")
                for k in ("gender", "case", "number"):
                    if not tok.get(k): errs.append(f"{where}: noun without {k}")
            if tok["pos"] == "VERB" and not tok.get("sep") and tok.get("form") in TENSE_AR and not tok.get("person"):
                errs.append(f"{where}: finite verb without person")
            if tok.get("sep") and "sepOf" not in tok: errs.append(f"{where}: particle without verb")
            if tok["pos"] in ("DET", "PREP", "NOUN", "VERB") and not tok.get("note"):
                errs.append(f"{where}: no grammar note")
        if not s["ar"]: errs.append(f"{text['id']}: sentence without translation")
    return errs


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    index, errs = [], []
    for spec in TEXTS:
        text = {k: spec[k] for k in ("id", "title", "titleAr", "level", "category", "categoryAr")}
        text["engine"] = ENGINE
        text["sentences"] = [build_sentence(src, ar) for src, ar in spec["sentences"]]
        errs += check(text)
        words = sum(t["pos"] != "PUNCT" for s in text["sentences"] for t in s["tokens"])
        (OUT / f"{text['id']}.json").write_text(json.dumps(text, ensure_ascii=False, indent=1))
        index.append({**{k: text[k] for k in ("id", "title", "titleAr", "level", "category", "categoryAr")},
                      "words": words})
    (OUT / "index.json").write_text(json.dumps(index, ensure_ascii=False, indent=1))
    imports = "\n".join(f"import t{k} from '../../assets/library/{t['id']}.json';" for k, t in enumerate(index))
    items = ", ".join(f"t{k}" for k in range(len(index)))
    (OUT.parents[1] / "src" / "data" / "library.ts").write_text(
        "// Generated by tools/library/build.py — do not edit.\n"
        "import type { LibraryText } from './types';\n"
        f"{imports}\n\n"
        f"export const LIBRARY = [{items}] as unknown as LibraryText[];\n")
    for e in errs: print("✗", e)
    total = sum(t["words"] for t in index)
    print(f"{len(index)} texts, {total} words, {len(errs)} problems")
    sys.exit(1 if errs else 0)


if __name__ == "__main__":
    main()
