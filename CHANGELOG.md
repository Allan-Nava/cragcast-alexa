# Changelog

## [Unreleased]

### Added
- First version: conditions by region, province or municipality, for today, tomorrow, the day after
  and the weekend; Lombardy's via ferratas; a home place and favourite crags in `lambda/config.json`.
- A page in Italian at <https://cragcast-alexa.vercel.app/>: what to ask, and how to install the skill.
- A logo, `public/logo.svg`: cragcast's crag inside a speech bubble, with the skill's icons and a social card.

### Changed
- Runs on Vercel's free plan (`api/alexa.mjs`), with Amazon's request signature, timestamp and skill ID
  checked: Amazon closed Alexa-hosted skills to new ones on 8 December 2026. AWS Lambda works too:
  `npm run package` builds the zip.
