# Backlog — cragcast-alexa

Single source of truth for planned work. Items keep a stable `CA-n` id; ROADMAP.md is generated
from this file (`npx backlogsync roadmap`) and never edited by hand.

```
## v0.2.0 — Title <!-- ms: phase=next -->

- [ ] **CA-99 — Short name**: what it is, why, what it touches. <!-- ca: prio=high size=M labels=voice -->
```

## v0.1.0 — It answers on a real Echo <!-- ms: phase=shipped -->

The first release: a real voice asks a real device, and gets a right answer.

- [x] **CA-1 — The skill**: conditions by region, province or municipality for the next three days,
  the via ferratas and a home place, from cragcast's published JSON, with no
  dependencies. <!-- ca: prio=high size=M labels=voice,data ver=0.1.0 -->
- [x] **CA-2 — Hosted for free**: a Vercel function that accepts only requests signed by Amazon,
  recent, and for the configured skill ID; every refusal has a test.
  <!-- ca: prio=high size=M labels=hosting ver=0.1.0 -->
- [x] **CA-3 — A page and a logo**: what to ask and how to install it, in Italian, at
  <https://cragcast-alexa.vercel.app/>. <!-- ca: prio=med size=S labels=docs ver=0.1.0 -->
- [x] **CA-4 — First answer from Alexa**: the model built in the console, `ALEXA_SKILL_ID` set on
  Vercel, and a right answer in the console's Test tab. Done on 2026-12-26: opening the skill and then
  "lecco" answered through Amazon's real signature, with nothing refused.
  <!-- ca: prio=high size=S labels=hosting ver=0.1.0 -->
- [x] **CA-5 — Tried by voice**: the skill opened and answered by voice on an Echo, on 2026-12-26. There
  was no systematic round of hard place names: what is misheard gets its own item when it is found.
  <!-- ca: prio=high size=M labels=voice ver=0.1.0 -->
- [x] **CA-6 — Release v0.1.0**: the README says it runs on a real Echo; changelog, tag and GitHub
  release, with the Lambda zip attached. <!-- ca: prio=med size=S labels=ci,docs ver=0.1.0 -->

## v0.2.0 — A conversation, not a question <!-- ms: phase=shipped -->

- [x] **CA-7 — Follow-up questions**: after an answer the session closed, so "e domenica?" or "e a
  Bergamo?" needed the whole phrase again. Done: one short question keeps the microphone open, and
  is not repeated; the place, the day and the topic (crags, via ferratas) are remembered; noise,
  silence or "grazie" closes it. How it feels on a real Echo is part of CA-5.
  <!-- ca: prio=high size=M labels=voice ver=0.1.0 -->
- [x] **CA-8 — The best day**: "qual è il giorno migliore in provincia di Lecco" compares the days and
  names one, or says they are the same, with what weighs on the others. The verdicts stay cragcast's;
  only the count is made here. From 3 pm today is left out. Works for the via ferratas too.
  <!-- ca: prio=high size=M labels=voice ver=0.1.0 -->
- [x] **CA-9 — Why not**: "perché no?" after an answer gives up to three reasons, with how many crags
  each holds back, from cragcast's reason codes. <!-- ca: prio=med size=S labels=voice ver=0.1.0 -->
- [x] **CA-11 — Places that follow cragcast**: a weekly workflow rebuilds the places, tests, commits and
  sends the model to Amazon, with nobody's computer involved. It stops, and says so, when more than
  one place in twenty is gone at once. <!-- ca: prio=med size=S labels=data,ci ver=0.2.0 -->

## v0.3.0 — Useful to other climbers <!-- ms: phase=now -->

- [ ] **CA-10 — In a routine**: check that an Alexa routine can open the skill, for instance on
  Friday evening, and document the steps. It is the closest thing to a notification that needs no
  permission. <!-- ca: prio=med size=S labels=docs -->
- [ ] **CA-12 — Favourites per person**: the first version had one list for everybody and was removed.
  It takes a place to store each person's choice, for free, and a privacy page, because then the
  skill keeps data. <!-- ca: prio=low size=L labels=data,voice -->
- [x] **CA-15 — The phrases deploy themselves**: a workflow sends `skill-package/` to Amazon at every
  push that changes it. Done: the first run with the real token updated the manifest and the model.
  <!-- ca: prio=high size=M labels=ci,hosting ver=0.1.0 -->
- [ ] **CA-16 — Beta test**: the Distribution page complete, Amazon's validation green, and a few
  climbers invited, for 90 days. <!-- ca: prio=med size=S labels=hosting,docs -->
- [ ] **CA-13 — Someone else installs it**: a climber who did not write the skill follows the page
  from start to end; every point where they stop is fixed. <!-- ca: prio=med size=S labels=docs -->
- [x] **CA-14 — Decide on the Alexa store**: decided to publish, in Italy and free, without waiting for a
  beta test. What certification and the free plans ask is in the README; Amazon's own checks pass, and
  run after every upload. <!-- ca: prio=low size=M labels=hosting,voice ver=main -->
- [ ] **CA-17 — In the store**: submitted from the console, certified by Amazon, then the README and the
  page say how to enable it. What the review refuses gets a test.
  <!-- ca: prio=high size=S labels=hosting,docs -->
