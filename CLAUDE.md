# CLAUDE.md — cragcast-alexa

An Alexa skill (it-IT) that reads cragcast's published JSON. `README.md` says what it does.

- **Repository in English, speech in Italian.** Sentences live in `lambda/lib/speech.js` only.
- **No dependencies in `lambda/`**: the package is a zip of that folder. It runs on AWS Lambda; Alexa-hosted skills closed to new ones on 2026-12-08.
- **The layout is the ASK CLI's**: `lambda/index.js`, `lambda/package.json`, `skill-package/`. Do not rename them.
- `lambda/areas.json` and the model's AREA values are generated: `npm run areas`, never by hand.
- The verdict is cragcast's. Never recompute it here; a new reason code needs its Italian in `REASON_IT`.
- Every answer from the data carries the OpenStreetMap and Open-Meteo credits in its card.
- `lambda/config.json` stays empty in this repository: a home and favourites are personal.
- Before a commit: `npm test`, then `npm run ask -- lecco` on the live data.
