# CLAUDE.md — cragcast-alexa

An Alexa skill (it-IT) that reads cragcast's published JSON. `README.md` says what it does.

- **Repository in English, speech in Italian.** Sentences live in `lambda/lib/speech.js` only.
- **Node 16, no dependencies in `lambda/`**: that is what Alexa-hosted skills run. No `fetch`, no ES modules.
- **The import layout is fixed by Amazon**: `lambda/index.js`, `lambda/package.json`, `skill-package/`. Do not rename them.
- `lambda/areas.json` and the model's AREA values are generated: `npm run areas`, never by hand.
- The verdict is cragcast's. Never recompute it here; a new reason code needs its Italian in `REASON_IT`.
- Every answer from the data carries the OpenStreetMap and Open-Meteo credits in its card.
- `lambda/config.json` stays empty in this repository: a home and favourites are personal.
- Before a commit: `npm test`, then `npm run ask -- lecco` on the live data.
