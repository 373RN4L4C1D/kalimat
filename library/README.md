# Bibliothek

Jede Datei in `src/` ist ein Text. Neue Datei anlegen oder ändern → GitHub analysiert ihn automatisch
(Workflow „Publish library“, wenige Minuten) → er erscheint in der App, ohne App-Update.

Aufbau einer Datei, z. B. `src/00-willkommen.md`:

```
---
id: willkommen
title: Willkommen
titleAr: أهلًا وسهلًا
level: A2
category: Persönlich
categoryAr: شخصي
order: 1
---
Hier steht der deutsche Text.

Leerzeilen trennen Absätze.
```

- `id`: eindeutig, nur Kleinbuchstaben, Ziffern und Bindestriche.
- `order`: kleinere Zahl = weiter oben in der Liste.
- `level`: A1, A2, B1, B2 oder C1.

`texts/` und `index.json` werden automatisch erzeugt – nicht von Hand ändern.

## Wie Texte analysiert werden

- **Ohne API (bevorzugt):** Grammatik mit spaCy (`de_core_news_lg`, freies Sprachmodell), arabische Bedeutungen
  und Satzübersetzungen in `tools/library/ar/` (Wörterbuch + eine Datei pro Text).
  ```
  node --experimental-strip-types tools/library/pages.ts > tools/library/work/pages.json
  python3 tools/library/parse.py
  python3 tools/library/assemble.py --write
  node --experimental-strip-types tools/library/publish.ts
  ```
  `assemble.py` meldet jedes Wort und jeden Satz ohne Arabisch.
- **Mit API (Rückfall):** Liegt für einen neuen Text in `src/` noch keine Analyse vor, analysiert ihn der Workflow
  „Publish library“ über die Analyse-Funktion (Haiku) – das braucht API-Guthaben.
