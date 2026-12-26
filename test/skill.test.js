'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { createHandler } = require('../lambda/index');
const { createLoader } = require('../lambda/lib/data');
const dates = require('../lambda/lib/dates');
const { AREAS, fromSlot } = require('../lambda/lib/areas');
const model = require('../skill-package/interactionModels/custom/it-IT.json');

const NOW = new Date('2026-12-26T09:00:00Z'); // a Saturday
const DAYS = ['2026-12-26', '2026-12-27', '2026-12-28'];

const day = (verdict, reasons = [], w = {}) => ({ verdict, reasons, weather: { rainLast48hMm: 0, rainDuringDayMm: 0, maxTemperatureC: 10, maxWindKmh: 5, ...w } });
const every = (d) => Object.fromEntries(DAYS.map((x) => [x, d]));
const crag = (id, name, municipality, provinceCode, d, aspect = null) => ({ id, name, municipality, provinceCode, region: 'Lombardia', aspect, days: every(d) });
const DATA = {
  generatedAt: '2026-12-26T07:00:00Z',
  days: DAYS,
  crags: [
    crag('a', 'Corna "Alta" & Bassa', 'Ballabio', 'LC', day('GO', [], { rainLast48hMm: 3 })),
    crag('b', 'Placca', 'Barzio', 'LC', day('GO'), 'S'),
    crag('c', 'Parete Nera', 'Barzio', 'LC', day('NO_GO', ['wall aspect not mapped: judged as a shaded wall', 'cold'], { maxTemperatureC: -1.2 })),
    crag('d', 'Sasso', 'Canzo', 'CO', day('MAYBE', ['strong wind'], { rainDuringDayMm: 1.2 })),
  ],
  ferrate: [{ id: 'f', name: 'Ferrata Uno', days: every(day('GO')) }, { id: 'g', name: 'Ferrata Due', days: every(day('NO_GO', ['fresh snow at the top'])) }],
};

const make = (over = {}) => createHandler({ load: async () => DATA, config: { home: null }, clock: () => NOW, log: () => {}, ...over });
const intent = (name, slots = {}, attributes) => ({
  session: { attributes },
  request: { type: 'IntentRequest', intent: { name, slots: Object.fromEntries(Object.entries(slots).map(([k, value]) => [k, { name: k, value }])) } },
});
const said = (r) => r.response.outputSpeech.ssml;

test('no date means tomorrow, and a known aspect is named first', async () => {
  const r = await make()(intent('ConditionsIntent', { area: 'Lecco' }));
  assert.match(said(r), /^<speak>Domani, domenica 27 dicembre, in provincia di Lecco, si va in 2 falesie su 3, no in 1\. Per esempio: Placca, a Barzio; Corna Alta &amp; Bassa, a Ballabio\./);
  assert.match(r.response.card.content, /OpenStreetMap contributors[\s\S]*Open-Meteo/);
});

test('a single crag: verdict, reasons, weather, and the aspect not known', async () => {
  assert.match(said(await make()(intent('ConditionsIntent', { area: 'canzo', date: '2026-12-26' }))),
    /Oggi, sabato 26 dicembre, a Canzo\. Sasso: forse, vento forte\. Massima 10 gradi, 1 millimetro di pioggia\. Non so com'è esposta/);
});

test('the weekend is both days; the part without data is said', async () => {
  const text = said(await make()(intent('ConditionsIntent', { area: 'Lecco', date: '2026-W52-WE' })));
  assert.match(text, /Oggi, sabato/);
  assert.match(text, /Domani, domenica/);
  const thursday = make({ clock: () => new Date('2026-12-24T09:00:00Z'), load: async () => ({ ...DATA, generatedAt: '2026-12-24T07:00:00Z', days: ['2026-12-24', '2026-12-25', '2026-12-26'] }) });
  assert.match(said(await thursday(intent('ConditionsIntent', { area: 'Lecco', date: '2026-W52-WE' }))), /Per domenica 27 dicembre non ho ancora i dati/);
});

test('a missing half is asked for and then remembered', async () => {
  const skill = make();
  const first = await skill(intent('ConditionsIntent', { date: '2026-12-28' }));
  assert.strictEqual(first.response.shouldEndSession, false);
  assert.match(said(await skill(intent('ConditionsIntent', { area: 'Lecco' }, first.sessionAttributes))), /Dopodomani, lunedì 28/);
  const far = await skill(intent('ConditionsIntent', { area: 'Lecco', date: '2027-01-20' }));
  assert.match(said(far), /solo per oggi, domani e dopodomani/);
  assert.match(said(await skill(intent('ConditionsIntent', { date: '2026-12-27' }, far.sessionAttributes))), /provincia di Lecco/);
});

test('after an answer it asks once for a follow-up', async () => {
  const skill = make();
  const next = async (r, slots) => skill(intent('FollowUpIntent', slots, JSON.parse(JSON.stringify(r.sessionAttributes))));
  const lecco = await skill(intent('ConditionsIntent', { area: 'Lecco' }));
  assert.strictEqual(lecco.response.shouldEndSession, false);
  assert.strictEqual(lecco.response.reprompt, undefined);
  assert.match(said(lecco), /Vuoi sapere altro\?<\/speak>$/);
  assert.doesNotMatch(lecco.response.card.content, /Vuoi sapere altro/);
  const yes = await skill(intent('AMAZON.YesIntent', {}, lecco.sessionAttributes));
  assert.match(said(yes), /Per quale giorno, o per quale zona/);
  assert.match(said(await next(yes, { date: '2026-12-28' })), /Dopodomani[\s\S]*provincia di Lecco/);
  const monday = await next(lecco, { date: '2026-12-28' });
  assert.match(said(monday), /Dopodomani, lunedì 28 dicembre, in provincia di Lecco/);
  assert.match(said(await next(monday, { area: 'Canzo' })), /Dopodomani, lunedì 28 dicembre, a Canzo/);
  const ferrate = await skill(intent('FerrateIntent'));
  assert.match(said(await next(ferrate, { date: '2026-12-28' })), /Dopodomani[\s\S]*Ferrata Uno/);
  assert.match(said(await next(ferrate, { area: 'Lecco' })), /provincia di Lecco/);
});

test('the best day: counted from the verdicts, today only until 3 pm', async () => {
  const d = (...v) => Object.fromEntries(DAYS.map((x, i) => [x, day(v[i], v[i] === 'GO' ? [] : ['cold'])]));
  const crags = [['GO', 'GO', 'NO_GO'], ['GO', 'MAYBE', 'NO_GO']].map((v, i) => ({ ...crag(`x${i}`, `X${i}`, 'Barzio', 'LC', null), days: d(...v) }));
  const load = async () => ({ ...DATA, crags });
  const morning = await make({ load })(intent('BestDayIntent', { area: 'Lecco' }));
  assert.match(said(morning), /In provincia di Lecco, il giorno migliore è oggi, sabato 26 dicembre: si va in 2 su 2\. Domani: si va in 1 su 2\. Dopodomani: tutto da evitare\. Pesa soprattutto: freddo\./);
  assert.strictEqual(morning.sessionAttributes.date, '2026-12-26');
  const evening = make({ load, clock: () => new Date('2026-12-26T15:00:00Z') });
  assert.match(said(await evening(intent('BestDayIntent', { area: 'Lecco' }))), /è domani, domenica 27 dicembre: si va in 1 su 2\. Dopodomani/);
  const same = await make()(intent('BestDayIntent', { area: 'Lecco' }));
  assert.match(said(same), /oggi, domani e dopodomani si equivalgono: si va in 2 su 3\. Vuoi/);
  const none = async () => ({ ...DATA, crags: [crag('n', 'N', 'Barzio', 'LC', day('NO_GO', ['cold']))] });
  assert.match(said(await make({ load: none })(intent('BestDayIntent', { area: 'Lecco' }))), /tutto da evitare\. Il motivo più comune: freddo/);
});

test('the best day asks for the place, and knows the via ferratas', async () => {
  const skill = make();
  const first = await skill(intent('BestDayIntent'));
  assert.match(said(first), /Di quale provincia/);
  assert.match(said(await skill(intent('ConditionsIntent', { area: 'Canzo' }, first.sessionAttributes))), /A Canzo, .*si equivalgono: forse/);
  assert.match(said(await skill(intent('BestDayIntent', { area: 'le ferrate' }))), /vie ferrate in Lombardia/);
  assert.match(said(await skill(intent('BestDayIntent', {}, { topic: 'ferrate' }))), /vie ferrate in Lombardia/);
  assert.match(said(await skill(intent('BestDayIntent', { area: 'Roma' }))), /Non conosco falesie a Roma/);
});

test('why: the reasons behind the last answer', async () => {
  const skill = make();
  const lecco = await skill(intent('ConditionsIntent', { area: 'Lecco' }));
  assert.match(said(await skill(intent('WhyIntent', {}, lecco.sessionAttributes))), /Domani, domenica 27 dicembre, in provincia di Lecco, 1 su 3 non è un sì: freddo, in 1\./);
  assert.match(said(await skill(intent('WhyIntent', {}, { topic: 'ferrate', answered: true }))), /neve fresca in cima, in 1/);
  assert.match(said(await skill(intent('WhyIntent', {}, { area: 'm-CO-canzo' }))), /a Canzo: vento forte\./);
  assert.match(said(await skill(intent('WhyIntent'))), /Di quale provincia/);
});

test('a day out of range keeps the topic', async () => {
  const skill = make();
  const far = await skill(intent('FerrateIntent', { date: '2027-01-20' }));
  assert.match(said(far), /Per quale giorno/);
  assert.match(said(await skill(intent('FollowUpIntent', { date: '2026-12-27' }, far.sessionAttributes))), /Ferrata Uno/);
});

test('noise or a no after an answer closes the session', async () => {
  const { sessionAttributes } = await make()(intent('ConditionsIntent', { area: 'Lecco' }));
  for (const name of ['AMAZON.FallbackIntent', 'AMAZON.NoIntent']) {
    assert.strictEqual((await make()(intent(name, {}, sessionAttributes))).response.shouldEndSession, true);
  }
});

test('a place without crags is refused, not guessed', async () => {
  const r = await make()(intent('ConditionsIntent', { area: 'Roma' }));
  assert.match(said(r), /Non conosco falesie a Roma/);
  assert.strictEqual(r.response.shouldEndSession, false);
});

test('opening: asks, or answers for home when it is set', async () => {
  const launch = { request: { type: 'LaunchRequest' } };
  assert.match(said(await make()(launch)), /Di quale provincia/);
  assert.match(said(await make({ config: { home: 'p-LC' } })(launch)), /provincia di Lecco/);
});

test('via ferratas', async () => {
  assert.match(said(await make()(intent('FerrateIntent'))), /si va in 1 su 2, forse in 0\. Per esempio: Ferrata Uno/);
});

test('old data is announced', async () => {
  const r = await make({ load: async () => ({ ...DATA, generatedAt: '2026-12-25T09:00:00Z' }) })(intent('FerrateIntent'));
  assert.match(said(r), /i dati sono di 24 ore fa/);
});

test('a failure is an answer, never an exception', async () => {
  assert.match(said(await make({ load: async () => { throw new Error('down'); } })(intent('FerrateIntent'))), /Riprova tra poco/);
  assert.deepStrictEqual(await make()({ request: { type: 'SessionEndedRequest' } }), { version: '1.0', response: {} });
  assert.match(said(await make()(intent('AMAZON.StopIntent'))), /Buone scalate/);
  assert.match(said(await make()(intent('AMAZON.FallbackIntent'))), /Non ho capito/);
});

test('the loader keeps fresh data, and old data when the site is down', async () => {
  let now = 0;
  let calls = 0;
  const load = createLoader(async () => { calls += 1; if (calls > 1) throw new Error('down'); return { n: calls }; }, () => now);
  assert.deepStrictEqual(await load('Lombardia'), { n: 1 });
  now = 60000;
  await load('Lombardia');
  assert.strictEqual(calls, 1);
  now = 3600000;
  assert.deepStrictEqual(await load('Lombardia'), { n: 1 });
  assert.strictEqual(calls, 2);
  await assert.rejects(load('Piemonte'));
});

test('dates: Italy decides the day, weeks cross the year', () => {
  assert.strictEqual(dates.today(new Date('2026-12-26T23:30:00Z')), '2026-12-27');
  assert.deepStrictEqual(dates.weekend(2026, 53), ['2027-01-02', '2027-01-03']);
  assert.strictEqual(dates.resolve('2026-W52', NOW, DAYS), null);
  assert.deepStrictEqual(dates.resolve('PRESENT_REF', NOW, DAYS).days, ['2026-12-26']);
});

test('slots: the resolved id wins over the words heard', () => {
  const slot = (code, id) => ({ value: 'leco', resolutions: { resolutionsPerAuthority: [{ status: { code }, values: [{ value: { id } }] }] } });
  assert.strictEqual(fromSlot(slot('ER_SUCCESS_MATCH', 'p-LC')).area.name, 'Lecco');
  assert.strictEqual(fromSlot({ value: 'leco', resolutions: { resolutionsPerAuthority: [{ status: { code: 'ER_SUCCESS_NO_MATCH' } }] } }).area, null);
  assert.strictEqual(fromSlot({ value: 'Trentino Alto Adige' }).area.kind, 'region');
});

test('the store texts keep Amazon\'s limits, and the examples are phrases of the model', () => {
  const { manifest } = require('../skill-package/skill.json');
  const it = manifest.publishingInformation.locales['it-IT'];
  assert.ok(it.summary.length <= 160 && it.description.length <= 4000 && it.name.length <= 50);
  assert.strictEqual(it.examplePhrases.length, 3);
  assert.doesNotMatch(it.summary + it.description, /alexa\.vercel\.app/); // Amazon: no "Alexa" in a domain the skill refers to
  const samples = model.interactionModel.languageModel.intents.flatMap((i) => i.samples);
  assert.ok(samples.includes('dove si arrampica {date} in provincia di {area}') && samples.includes('come sono le ferrate'));
});

test('the model and the code know the same places and intents', () => {
  const lm = model.interactionModel.languageModel;
  assert.deepStrictEqual(lm.types.find((t) => t.name === 'AREA').values.map((v) => v.id), AREAS.map((a) => a.id));
  const all = lm.intents.flatMap((i) => i.samples);
  assert.strictEqual(new Set(all).size, all.length, 'a sample in two intents');
  for (const i of lm.intents) {
    assert.strictEqual(new Set(i.samples).size, i.samples.length, `${i.name}: a sample twice`);
    const slots = (i.slots || []).map((s) => s.name);
    for (const s of i.samples) for (const [, used] of s.matchAll(/\{(\w+)\}/g)) assert.ok(slots.includes(used), `${i.name}: {${used}}`);
  }
  assert.ok(lm.invocationName.split(' ').length >= 2);
});
