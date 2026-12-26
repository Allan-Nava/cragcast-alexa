'use strict';
// Talk to the skill without Alexa, on the live data:
//
//   npm run ask -- lecco              tomorrow
//   npm run ask -- arco 2026-12-28    a day
//   npm run ask -- ferrate            the via ferratas
//   npm run ask                       opening the skill

const { handler } = require('../lambda/index');

const [what, date] = process.argv.slice(2);
const slots = { ...(date ? { date: { name: 'date', value: date } } : {}) };
let request = { type: 'LaunchRequest' };
if (what === 'ferrate') request = { type: 'IntentRequest', intent: { name: 'FerrateIntent', slots } };
else if (what === 'preferite') request = { type: 'IntentRequest', intent: { name: 'FavouritesIntent', slots } };
else if (what) request = { type: 'IntentRequest', intent: { name: 'ConditionsIntent', slots: { ...slots, area: { name: 'area', value: what } } } };

handler({ version: '1.0', session: { new: true }, request })
  .then((r) => console.log(r.response.outputSpeech.ssml.replace(/<[^>]+>/g, '')));
