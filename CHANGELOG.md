# Changelog

## [Unreleased]

### Added
- First version: conditions by region, province or municipality, for today, tomorrow, the day after
  and the weekend; Lombardy's via ferratas; a home place in `SKILL_CONFIG`.
- A page in Italian at <https://cragcast-alexa.vercel.app/>: what to ask, and how to install the skill.
- A logo, `public/logo.svg`: cragcast's crag inside a speech bubble, with the skill's icons and a social card.
- Follow-ups: after an answer the skill asks *Vuoi sapere altro?*, and *e domenica?* or *e a Bergamo?*
  keeps the place, the day or the topic of the question before.
- *Qual è il giorno migliore?* compares the days, for a place or the via ferratas; *perché no?* gives the
  reasons behind the last answer.
- `skill-package/` is sent to Amazon by a workflow at every push that changes it, once a token is set.
- The store's texts and icons, ready for a beta test.

### Fixed
- A day out of range asked about the via ferratas no longer forgets what it was about.

### Changed
- No more favourite crags: they were one list for everybody who used the skill.
- Runs on Vercel's free plan (`api/alexa.mjs`), with Amazon's request signature, timestamp and skill ID
  checked: Amazon closed Alexa-hosted skills to new ones on 8 December 2026. AWS Lambda works too:
  `npm run package` builds the zip.
