<p align="center"><img src="public/logo.svg" width="96" height="96" alt="Meteo falesie logo"></p>

# cragcast-alexa

**"Alexa, chiedi a meteo falesie dove si arrampica domani."** An Alexa skill, in Italian, that reads
[cragcast](https://github.com/Allan-Nava/cragcast)'s verdicts aloud: 780 crags in Lombardy, Piedmont
and Trentino-Alto Adige, and Lombardy's via ferratas, for today, tomorrow and the day after.

No server of your own, no account to link, no dependencies: the skill reads the JSON that cragcast publishes on
GitHub Pages every three hours.

**Documentation, in Italian:** [guide](https://cragcast-alexa.vercel.app/guida),
[install](https://cragcast-alexa.vercel.app/installa),
[how it works](https://cragcast-alexa.vercel.app/come-funziona)

**Status: 0.2.0.** It answers by voice on a real Echo, as a private skill; it is not in the Alexa store.
A place the Echo mishears is worth an [issue](https://github.com/Allan-Nava/cragcast-alexa/issues).

## What you can ask

| Say | You get |
|---|---|
| *Alexa, apri meteo falesie* | a question: which province or municipality |
| *…dove si arrampica domani in provincia di Lecco* | how many crags are a yes, and three of them |
| *…com'è Arco questo weekend* | the same, day by day |
| *…qual è il giorno migliore ad Arco* | the three days compared; from 3 pm, without today |
| *…come sono le ferrate* | Lombardy's via ferratas |
| *…ricorda la provincia di Lecco* | from then on, an answer for Lecco when you name no place |

Every question but the first starts with *Alexa, chiedi a meteo falesie…*. Without a day, the answer
is about tomorrow.

After an answer it asks *Vuoi sapere altro?*: *e domenica?* or *e a Bergamo?* is enough, the rest is
remembered. *Perché no?* gives the reasons, *qual è il giorno migliore* compares the days. Say nothing, or *grazie*, and it closes.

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

## Deploy the phrases by themselves

Vercel deploys the code at every push, but what Alexa listens for lives at Amazon. With this setup, done
once, a push that touches `skill-package/` sends it there: the model, the endpoint and the store's texts,
to the skill's **development** version only. Nothing is submitted for certification.

1. Get a token, limited to skills and models. Open the link it prints, sign in, and paste the code back
   (the `x` values are placeholders: without them `ask-cli` asks for a configuration file):

   ```bash
   AWS_ACCESS_KEY_ID=x AWS_SECRET_ACCESS_KEY=x ASK_REFRESH_TOKEN=x ASK_VENDOR_ID=x npx -y ask-cli@2.30.7 util generate-lwa-tokens --no-browser --scopes "alexa::ask:skills:readwrite alexa::ask:models:readwrite"
   ```

2. Copy the value of `refresh_token` from the output, and paste it when this asks for it:

   ```bash
   gh secret set ASK_REFRESH_TOKEN
   ```

3. Set the skill to update. Until this exists the workflow is skipped:

   ```bash
   gh variable set ALEXA_SKILL_ID --body <your skill ID>
   ```

In a fork, first change the endpoint and the icons in [`skill.json`](skill-package/skill.json) to your
own address. The token can change every skill of the developer account: keep it only in the secret. To
revoke it, remove the app from the Amazon account's *Login with Amazon* settings.

The same run then starts Amazon's certification checks and lists what does not pass.

## The Alexa store

Decided on 26 December 2026: the skill goes to the store, in Italy, free. What that asks:

- **Amazon's rules.** After an answer the skill asks a question or closes; no "Alexa" in the domain of a
  site it refers to; no choice kept for one person and used for all. No privacy page is needed while the
  skill keeps no data.
- **Vercel's Hobby plan** allows personal or non-commercial use: no adverts, no purchases.
- **`SKILL_CONFIG` stays unset** on the public deployment.
- **Code and phrases travel apart.** A push to `main` changes the answers of the public skill at once; new
  phrases reach only the development version, until Amazon certifies them again. So the code must keep
  answering the phrases that are live.

Submitting is done by hand, in the console: it accepts Amazon's terms.

## A place for each person

*Ricorda la provincia di Lecco* keeps one place per Amazon account; *dimentica la mia zona* deletes it. It
takes a database, [Upstash Redis](https://upstash.com/pricing/redis), whose free plan is far beyond what a
skill like this uses:

1. In the Vercel project, *Storage → Create Database → Upstash for Redis*, free plan, a region in Europe.
2. Connect it to the project: Vercel sets `KV_REST_API_URL` and `KV_REST_API_TOKEN`. Deploy again.

What is kept is the area's `id`, under a SHA-256 hash of Alexa's user ID, for a year from the last use.
Without the database the skill works as before, and says it cannot remember. If the database does not answer
in a second and a half, the skill asks for the place.

For a skill in the store this means keeping data. Before submitting it: a privacy page on a domain without
"Alexa" in it, its address in `privacyPolicyUrl`, and `usesPersonalInfo` looked at again.

## One home for everybody

On Vercel, the environment variable `SKILL_CONFIG` sets the place used when you name none, so that opening
the skill answers at once. Deploy again after changing it:

```json
{ "home": "p-LC" }
```

Its value is an `id` from [`lambda/areas.json`](lambda/areas.json): `p-LC` is the province of Lecco. It
holds for everybody who uses the skill, so **leave it unset for a skill others use**.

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
          │         lib/store.js   the place each person asked to remember (optional)
          └── skill-package/       the phrases Alexa listens for
```

- **You name a place, not a crag.** Crag names such as *Klettergarten Hintersegg* are hard for Italian
  speech recognition; provinces and municipalities are not.
- **Which crags are named first:** those whose aspect is known, then the drier, then the warmer.
- **Data older than 12 hours is announced.** If GitHub Pages does not answer, the skill says so.
- `npm run areas` rebuilds the list of places, in the code, in the model and in the guide's search, when cragcast adds some. A weekly
  workflow does it alone: it rebuilds, tests, commits and sends the model to Amazon.

`npm test` runs the tests, with Node 16.17 or later; there is nothing to install.

## Limits

- The verdict is an estimate from the forecast, and most walls have no aspect in OpenStreetMap: those
  are judged as shaded. **It does not replace looking at the rock**, or the avalanche bulletin.
- The skill answers when asked. It does not send notifications.

## Data and licence

Code: MIT, see [LICENSE](LICENSE). Crags: © OpenStreetMap contributors, ODbL. Weather:
[Open-Meteo.com](https://open-meteo.com), CC BY 4.0. This project is not affiliated with Amazon.
