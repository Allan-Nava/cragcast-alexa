# Backlog — cragcast-alexa

Single source of truth for planned work. Items keep a stable `CA-n` id; ROADMAP.md is generated
from this file (`npx backlogsync roadmap`) and never edited by hand.

```
## v0.2.0 — Title <!-- ms: phase=next -->

- [ ] **CA-99 — Short name**: what it is, why, what it touches. <!-- ca: prio=high size=M labels=voice -->
```

## v0.1.0 — It answers on a real Echo <!-- ms: phase=now -->

The code is tested and deployed; what is missing is a real voice asking a real device.

- [x] **CA-1 — The skill**: conditions by region, province or municipality for the next three days,
  the via ferratas and a home place, from cragcast's published JSON, with no
  dependencies. <!-- ca: prio=high size=M labels=voice,data ver=main -->
- [x] **CA-2 — Hosted for free**: a Vercel function that accepts only requests signed by Amazon,
  recent, and for the configured skill ID; every refusal has a test.
  <!-- ca: prio=high size=M labels=hosting ver=main -->
- [x] **CA-3 — A page and a logo**: what to ask and how to install it, in Italian, at
  <https://cragcast-alexa.vercel.app/>. <!-- ca: prio=med size=S labels=docs ver=main -->
- [x] **CA-4 — First answer from Alexa**: the model built in the console, `ALEXA_SKILL_ID` set on
  Vercel, and a right answer in the console's Test tab. Done on 2026-12-26: opening the skill and then
  "lecco" answered through Amazon's real signature, with nothing refused.
  <!-- ca: prio=high size=S labels=hosting ver=main -->
- [ ] **CA-5 — Every phrase tried by voice**: the phrases of the README said to an Echo, at least
  one per intent and ten places among the hard ones; what is misheard is fixed in the model or
  written down as a limit. <!-- ca: prio=high size=M labels=voice -->
- [ ] **CA-6 — Release v0.1.0**: the README's "not tried on a real Echo" goes, the changelog gets
  its version, tag and GitHub release. After CA-4 and CA-5. <!-- ca: prio=med size=S labels=ci,docs -->

## v0.2.0 — A conversation, not a question <!-- ms: phase=next -->

- [x] **CA-7 — Follow-up questions**: after an answer the session closed, so "e domenica?" or "e a
  Bergamo?" needed the whole phrase again. Done: one short question keeps the microphone open, and
  is not repeated; the place, the day and the topic (crags, via ferratas) are remembered; noise,
  silence or "grazie" closes it. How it feels on a real Echo is part of CA-5.
  <!-- ca: prio=high size=M labels=voice ver=main -->
- [x] **CA-8 — The best day**: "qual è il giorno migliore in provincia di Lecco" compares the days and
  names one, or says they are the same, with what weighs on the others. The verdicts stay cragcast's;
  only the count is made here. From 3 pm today is left out. Works for the via ferratas too.
  <!-- ca: prio=high size=M labels=voice ver=main -->
- [x] **CA-9 — Why not**: "perché no?" after an answer gives up to three reasons, with how many crags
  each holds back, from cragcast's reason codes. <!-- ca: prio=med size=S labels=voice ver=main -->
- [ ] **CA-10 — In a routine**: check that an Alexa routine can open the skill, for instance on
  Friday evening, and document the steps. It is the closest thing to a notification that needs no
  permission. <!-- ca: prio=med size=S labels=docs -->
- [ ] **CA-11 — Places that follow cragcast**: a weekly job that rebuilds `areas.json` and fails when
  it differs from the committed one. The model still has to be pasted in the console by hand, so
  the failure says so. <!-- ca: prio=med size=S labels=data,ci -->

## v0.3.0 — Useful to other climbers <!-- ms: phase=later -->

- [ ] **CA-12 — Favourites per person**: the first version had one list for everybody and was removed.
  It takes a place to store each person's choice, for free, and a privacy page, because then the
  skill keeps data. <!-- ca: prio=low size=L labels=data,voice -->
- [x] **CA-15 — The phrases deploy themselves**: a workflow sends `skill-package/` to Amazon at every
  push that changes it. Done: the first run with the real token updated the manifest and the model.
  <!-- ca: prio=high size=M labels=ci,hosting ver=main -->
- [ ] **CA-16 — Beta test**: the Distribution page complete, Amazon's validation green, and a few
  climbers invited, for 90 days. <!-- ca: prio=med size=S labels=hosting,docs -->
- [ ] **CA-13 — Someone else installs it**: a climber who did not write the skill follows the page
  from start to end; every point where they stop is fixed. <!-- ca: prio=med size=S labels=docs -->
- [ ] **CA-14 — Decide on the Alexa store**: what certification asks, whether the free plans' terms
  allow a public skill, after a beta test with people who climb.
  The outcome is a decision written in the README, not a promise to publish.
  <!-- ca: prio=low size=M labels=hosting,voice -->
