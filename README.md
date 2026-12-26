<p align="center"><img src="public/logo.svg" width="96" height="96" alt="Meteo falesie logo"></p>

# cragcast-alexa

**"Alexa, chiedi a meteo falesie dove si arrampica domani."** An Alexa skill, in Italian, that reads
[cragcast](https://github.com/Allan-Nava/cragcast)'s verdicts aloud: 780 crags in Lombardy, Piedmont
and Trentino-Alto Adige, and Lombardy's via ferratas, for today, tomorrow and the day after.

No server of your own, no account to link, no dependencies: the skill reads the JSON that cragcast publishes on
GitHub Pages every three hours.

**What it is, in Italian:** <https://cragcast-alexa.vercel.app/>

**Status: 0.1.0, not tried on a real Echo yet.** It answers in Alexa's simulator, on the live data; the
Italian phrases still have to meet a real voice.

## What you can ask

| Say | You get |
|---|---|
| *Alexa, apri meteo falesie* | a question: which province or municipality |
| *…dove si arrampica domani in provincia di Lecco* | how many crags are a yes, and three of them |
| *…com'è Arco questo weekend* | the same, day by day |
| *…come sono le ferrate* | Lombardy's via ferratas |
| *…come sono le mie falesie* | your favourites, one by one |

Every question but the first starts with *Alexa, chiedi a meteo falesie…*. Without a day, the answer
is about tomorrow.

After an answer the microphone stays open for a few seconds: *e domenica?* or *e a Bergamo?* is enough,
the rest is remembered. Say nothing, or *grazie*, and it closes.

An answer sounds like this:

> Domani, domenica 27 dicembre, in provincia di Lecco, si va in 45 falesie su 48, forse in 3. Per
> esempio: Placca del Bhikku, a Barzio; Lagoland, a Varenna; Sass Negher, a Colico.

## Install it on your own Echo

The skill stays private to your account, as a skill in development: it does not need Amazon's review.

Amazon closed its free hosting to new skills on 8 December 2026, so the code runs on
[Vercel](https://vercel.com), whose Hobby plan is free for personal use and stops, rather than bills, past
its limits.

**The skill**, in the [Alexa developer console](https://developer.amazon.com/alexa/console/ask), signed in
with the **same Amazon account as your Echo**:

1. *Create Skill*: any name, primary locale **Italian (IT)**, type **Custom**, hosting **Provision your
   own**, template **Start from Scratch**.
2. *Build → Interaction Model → JSON Editor*: paste
   [`it-IT.json`](skill-package/interactionModels/custom/it-IT.json), save and build.
3. *Endpoint*: copy **Your Skill ID**.

**The code**, on Vercel:

4. Fork this repository and import it as a new project, without changing the build settings.
5. Add the environment variable `ALEXA_SKILL_ID` with the ID of step 3, then deploy. From then on every
   push to `main` deploys by itself.

**Together:**

6. In the skill's *Endpoint* choose **HTTPS**, and as default region
   `https://<your project>.vercel.app/api/alexa`, with the certificate option *My development endpoint is a
   sub-domain of a domain that has a wildcard certificate*. Save.
7. *Test* tab: set testing to **Development**. Then say *Alexa, apri meteo falesie*.

The function answers signed requests from Alexa for your skill only; anything else gets a 400.

<details><summary>On AWS Lambda instead</summary>

`npm run package` writes `dist/skill.zip`. Create a Node.js 24 function in Europe (Ireland), upload the zip,
set the timeout to 10 seconds and the memory to 512 MB, add the *Alexa* trigger with the Skill ID, and use
the function's ARN as the skill's endpoint.
</details>

## Your home and your favourites

In the environment variable `SKILL_CONFIG` on Vercel, so that they stay out of the repository (or in
[`lambda/config.json`](lambda/config.json) on Lambda). Deploy again after changing it:

```json
{ "home": "p-LC", "favourites": ["osm-way-238134303"] }
```

- `home` is used when you name no place. Its value is an `id` from [`lambda/areas.json`](lambda/areas.json):
  `p-LC` is the province of Lecco.
- `favourites` are cragcast's crag ids: open a crag on [the page](https://allan-nava.github.io/cragcast/)
  and copy what follows `crag=` in the address.

## Try it without an Echo

```bash
npm run ask -- lecco
```

It answers on the live data. `npm run ask -- arco 2026-12-28` asks about a day, `npm run ask -- ferrate`
about the via ferratas.

## How it works

```
 Echo ──▶ Alexa ──▶ api/alexa.mjs   checks Amazon's signature (lib/verify.js)
          │         lambda/index.js ──▶ cragcast's conditions*.json (GitHub Pages)
          │         lib/areas.js   the place heard → region, province or municipality
          │         lib/dates.js   "domani", "sabato", "questo weekend" → days
          │         lib/speech.js  the sentences
          └── skill-package/       the phrases Alexa listens for
```

- **You name a place, not a crag.** Crag names such as *Klettergarten Hintersegg* are hard for Italian
  speech recognition; provinces and municipalities are not. Your favourites cover single crags.
- **Which crags are named first:** those whose aspect is known, then the drier, then the warmer.
- **Data older than 12 hours is announced.** If GitHub Pages does not answer, the skill says so.
- `npm run areas` rebuilds the list of places, in the code and in the model, when cragcast adds some.

`npm test` runs the tests, with Node 16.17 or later; there is nothing to install.

## Limits

- The verdict is an estimate from the forecast, and most walls have no aspect in OpenStreetMap: those
  are judged as shaded. **It does not replace looking at the rock**, or the avalanche bulletin.
- The skill answers when asked. It does not send notifications.

## Data and licence

Code: MIT, see [LICENSE](LICENSE). Crags: © OpenStreetMap contributors, ODbL. Weather:
[Open-Meteo.com](https://open-meteo.com), CC BY 4.0. This project is not affiliated with Amazon.
