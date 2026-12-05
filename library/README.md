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
