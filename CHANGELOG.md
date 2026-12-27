# Changelog

## [Unreleased]

### Added
- *Ricorda la provincia di Lecco*: the skill keeps one place per Amazon account and answers for it when none is
  named, from the opening on. *Dimentica la mia zona* deletes it, and a year without use does too. It takes a
  free Upstash Redis database; without one nothing changes.
- Documentation in Italian on the site: a guide with a search over the places, the installation with the
  usual mistakes, how it works and privacy.
- Amazon's certification checks run after every upload of `skill-package/`.

## [0.2.0] - 2026-12-26

### Added
- The places follow cragcast by themselves: a weekly workflow rebuilds the list, tests, commits, and sends
  the model to Amazon. It stops when too many places are gone at once.

## [0.1.0] - 2026-12-26

First release.

### Added
- Conditions by region, province or municipality, for today, tomorrow, the day after and the weekend:
  780 crags in Lombardy, Piedmont and Trentino-Alto Adige, and Lombardy's via ferratas.
- Follow-ups: after an answer the skill asks *Vuoi sapere altro?*, and *e domenica?* or *e a Bergamo?*
  keeps the place, the day or the topic of the question before.
- *Qual è il giorno migliore?* compares the days, for a place or the via ferratas; *perché no?* gives the
  reasons behind the last answer.
- A home place, in `SKILL_CONFIG`.
- Runs on Vercel's free plan (`api/alexa.mjs`), with Amazon's request signature, timestamp and skill ID
  checked. AWS Lambda works too: `npm run package` builds the zip.
- `skill-package/` is sent to Amazon by a workflow at every push that changes it, once a token is set.
- A page in Italian, <https://cragcast-alexa.vercel.app/>, a logo, and the store's texts and icons.
