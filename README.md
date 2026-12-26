# cragcast-alexa

**"Alexa, chiedi a meteo falesie dove si arrampica domani."** An Alexa skill, in Italian, that reads
[cragcast](https://github.com/Allan-Nava/cragcast)'s verdicts aloud: 780 crags in Lombardy, Piedmont
and Trentino-Alto Adige, and Lombardy's via ferratas, for today, tomorrow and the day after.

No server, no account to link, no dependencies: the skill reads the JSON that cragcast publishes on
GitHub Pages every three hours.

**Status: 0.1.0, not tried on a real Echo yet.** The code is tested and runs on the live data; the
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

An answer sounds like this:

> Domani, domenica 27 dicembre, in provincia di Lecco, si va in 45 falesie su 48, forse in 3. Per
> esempio: Placca del Bhikku, a Barzio; Lagoland, a Varenna; Sass Negher, a Colico.

## Install it on your own Echo

The skill stays private to your account, as a skill in development: it does not need Amazon's review.

Amazon stopped offering its free hosting (Alexa-hosted) for new skills on 8 December 2026, so the code
runs in an AWS Lambda function of your own.

**Build the package:** `npm run package` writes `dist/skill.zip`.

**The skill**, in the [Alexa developer console](https://developer.amazon.com/alexa/console/ask), signed in
with the **same Amazon account as your Echo**:

1. *Create Skill*: any name, primary locale **Italian (IT)**, type **Custom**, hosting **Provision your
   own**, template **Start from Scratch**.
2. *Build → Interaction Model → JSON Editor*: paste
   [`it-IT.json`](skill-package/interactionModels/custom/it-IT.json), save and build.
3. *Endpoint*: choose **AWS Lambda ARN** and copy **Your Skill ID**.

**The function**, in the [AWS console](https://console.aws.amazon.com/lambda), region **Europe (Ireland)**:

4. *Create function*: author from scratch, runtime **Node.js 24.x**.
5. *Code → Upload from → .zip file*: `dist/skill.zip`.
6. *Configuration → General configuration*: timeout **10 seconds**, memory **512 MB**. The default of 3
   seconds can be too short for the first answer.
7. *Add trigger → Alexa* (Alexa Skills Kit), with the Skill ID of step 3. Copy the function's **ARN**.

**Together:** paste the ARN in the skill's *Endpoint* as the default region, save, open the *Test* tab and
set testing to **Development**. Then say *Alexa, apri meteo falesie*.

## Your home and your favourites

In [`lambda/config.json`](lambda/config.json), before `npm run package`, or in the Lambda console's code
editor followed by *Deploy*:

```json
{
  "home": "p-LC",
  "favourites": ["osm-way-238134303"]
}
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
 Echo ──▶ Alexa ──▶ lambda/index.js ──▶ cragcast's conditions*.json (GitHub Pages)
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
