# CLAUDE.md — cragcast-alexa

An Alexa skill (it-IT) that reads cragcast's published JSON. `README.md` says what it does.

- **Repository in English, speech in Italian.** Sentences live in `lambda/lib/speech.js` only.
- **No dependencies.** `lambda/` is the skill; `api/alexa.mjs` serves it on Vercel, which deploys `main` at every push. Alexa-hosted skills closed to new ones on 2026-12-08.
- **`lambda/lib/verify.js` is the only thing between the internet and the skill**: every check has a refusal test, keep it so.
- **The layout is the ASK CLI's**: `lambda/index.js`, `lambda/package.json`, `skill-package/`. Do not rename them.
- `lambda/areas.json` and the model's AREA values are generated: `npm run areas`, never by hand.
- The verdict is cragcast's. Never recompute it here; a new reason code needs its Italian in `REASON_IT`.
- Every answer from the data carries the OpenStreetMap and Open-Meteo credits in its card.
- `lambda/lib/store.js` keeps one thing, the place a person asked to remember, under a hash. Keeping anything
  more changes `/come-funziona#privacy` and what Amazon was told. An answer never depends on the store.
- `lambda/config.json` stays empty in this repository: a home is personal.
- Before a commit: `npm test`, then `npm run ask -- lecco` on the live data.
- `public/` is the documentation Vercel serves (`/guida` is `guida.html`), in Italian, on nava-ui from the CDN; with it, no other file of the repository is public there. The README's install steps and `/installa` say the same thing. No counts of places in the text: the weekly job changes them.
- `BACKLOG.md` is the source of the issues and milestones, synced at every push: edit it, never the issues; then `npx backlogsync roadmap`.
- `skill-package/` goes to Amazon at every push (`.github/workflows/skill.yml`), to the development version. The skill's texts, speech and cards never link `cragcast-alexa.vercel.app`: Amazon refuses "Alexa" in the domain of a URL a skill refers to.
