'use strict';
const test = require('node:test');
const assert = require('node:assert');
const http = require('http');
const https = require('https');
const { createHandler } = require('../lambda/index');
const { TTL_S, createStore, key, post } = require('../lambda/lib/store');

const DAYS = ['2026-12-26', '2026-12-27', '2026-12-28'];
const crag = (name, provinceCode) => ({
  id: name, name, municipality: 'Qui', provinceCode, region: 'Lombardia', aspect: 'S',
  days: Object.fromEntries(DAYS.map((d) => [d, { verdict: 'GO', reasons: [], weather: { rainLast48hMm: 0, rainDuringDayMm: 0, maxTemperatureC: 10, maxWindKmh: 5 } }])),
});
const DATA = { generatedAt: '2026-12-26T07:00:00Z', days: DAYS, crags: [crag('Uno', 'LC'), crag('Due', 'BG')], ferrate: [] };

/** A store on a Map that answers the three commands the way Redis does. */
function memory() {
  const kept = new Map();
  const send = async (url, token, [command, k, v]) => {
    if (command === 'SET') { kept.set(k, v); return 'OK'; }
    if (command === 'DEL') return kept.delete(k) ? 1 : 0;
    assert.strictEqual(command, 'GETEX');
    return kept.has(k) ? kept.get(k) : null;
  };
  return { kept, store: createStore({ url: 'https://db', token: 't', send }) };
}
const make = (store, over = {}) => createHandler({ load: async () => DATA, config: { home: null }, clock: () => new Date('2026-12-26T09:00:00Z'), log: () => {}, store, ...over });
const from = (userId, request, attributes) => ({ context: { System: { user: { userId } } }, session: { attributes }, request });
const launch = { type: 'LaunchRequest' };
const intent = (name, slots = {}) => ({ type: 'IntentRequest', intent: { name, slots: Object.fromEntries(Object.entries(slots).map(([k, value]) => [k, { name: k, value }])) } });
const said = (r) => r.response.outputSpeech.ssml;

test('a remembered place answers the opening and the questions without a place, for that person only', async () => {
  const { store, kept } = memory();
  const skill = make(store);
  assert.match(said(await skill(from('anna', intent('RememberIntent', { area: 'Lecco' })))), /^<speak>Fatto\..* la tua zona: Lecco\./);
  assert.match(said(await skill(from('anna', launch))), /provincia di Lecco/);
  assert.match(said(await skill(from('anna', intent('ConditionsIntent', { date: '2026-12-28' })))), /Dopodomani.*provincia di Lecco/);
  assert.match(said(await skill(from('anna', intent('BestDayIntent')))), /provincia di Lecco/);
  assert.match(said(await skill(from('anna', intent('ConditionsIntent', { area: 'Bergamo' })))), /provincia di Bergamo/);
  assert.match(said(await skill(from('bruno', launch))), /Di quale provincia/);
  // What is kept: a hash and an area id, never Alexa's user ID.
  assert.deepStrictEqual([...kept], [[key('anna'), 'p-LC']]);
  assert.ok(!key('anna').includes('anna'));
});

test('forgetting deletes it', async () => {
  const { store, kept } = memory();
  const skill = make(store);
  await skill(from('anna', intent('RememberIntent', { area: 'Lecco' })));
  assert.match(said(await skill(from('anna', intent('ForgetIntent')))), /non ricordo nessuna zona/);
  assert.strictEqual(kept.size, 0);
  assert.match(said(await skill(from('anna', launch))), /Di quale provincia/);
});

test('remembering asks for the place, takes the one just named, and refuses an unknown one', async () => {
  const { store, kept } = memory();
  const skill = make(store);
  const asked = await skill(from('anna', intent('RememberIntent')));
  assert.match(said(asked), /vuoi che ricordi/);
  const wrong = await skill(from('anna', intent('ConditionsIntent', { area: 'Roma' }), asked.sessionAttributes));
  assert.match(said(wrong), /Non conosco falesie a Roma/);
  assert.strictEqual(kept.size, 0);
  await skill(from('anna', intent('ConditionsIntent', { area: 'Lecco' }), wrong.sessionAttributes));
  assert.deepStrictEqual([...kept.values()], ['p-LC']);
  const answer = await skill(from('anna', intent('ConditionsIntent', { area: 'Bergamo' })));
  await skill(from('anna', intent('RememberIntent'), answer.sessionAttributes));
  assert.deepStrictEqual([...kept.values()], ['p-BG']);
  // "cambia la mia zona" right after the answer for that very place: which one, then?
  const opened = await skill(from('anna', launch));
  assert.match(said(await skill(from('anna', intent('RememberIntent'), opened.sessionAttributes))), /vuoi che ricordi/);
});

test('a question with a day is a question, even while the place to remember is awaited', async () => {
  const { store, kept } = memory();
  const r = await make(store)(from('anna', intent('ConditionsIntent', { area: 'Lecco', date: '2026-12-28' }), { topic: 'remember' }));
  assert.match(said(r), /Dopodomani/);
  assert.strictEqual(kept.size, 0);
});

test('a broken store never breaks an answer, and never claims to have saved', async () => {
  const broken = createStore({ url: 'https://db', token: 't', send: async () => { throw new Error('down'); } });
  const skill = make(broken);
  assert.match(said(await skill(from('anna', launch))), /Di quale provincia/);
  assert.match(said(await skill(from('anna', intent('ConditionsIntent', { area: 'Lecco' })))), /provincia di Lecco/);
  assert.match(said(await skill(from('anna', intent('RememberIntent', { area: 'Lecco' })))), /Non riesco a salvare/);
  assert.match(said(await skill(from('anna', intent('ForgetIntent')))), /Non riesco a cancellare/);
});

test('without a database it remembers nothing, says so, and its help does not offer it', async () => {
  assert.strictEqual(createStore({}), null);
  const skill = make(null);
  assert.match(said(await skill(from('anna', intent('RememberIntent', { area: 'Lecco' })))), /non può ricordare/);
  assert.doesNotMatch(said(await skill(from('anna', intent('AMAZON.HelpIntent')))), /ricorda/);
  assert.match(said(await make(memory().store)(from('anna', intent('AMAZON.HelpIntent')))), /ricorda la provincia/);
});

test('the request to the database: command, token, expiry, errors and silence', async (t) => {
  const seen = [];
  let reply = [200, '{"result":"p-LC"}'];
  const server = http.createServer((req, res) => {
    let body = '';
    req.on('data', (c) => { body += c; });
    req.on('end', () => {
      seen.push([req.method, req.headers.authorization, JSON.parse(body)]);
      if (reply) res.writeHead(reply[0]).end(reply[1]);
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const real = https.request;
  https.request = (url, options, cb) => http.request(url.replace('https:', 'http:'), options, cb);
  const url = `https://127.0.0.1:${server.address().port}`;
  try {
    const store = createStore({ url, token: 'secret' });
    assert.strictEqual(await store.get('anna'), 'p-LC');
    await store.set('anna', 'p-BG');
    assert.deepStrictEqual(seen, [
      ['POST', 'Bearer secret', ['GETEX', key('anna'), 'EX', TTL_S]],
      ['POST', 'Bearer secret', ['SET', key('anna'), 'p-BG', 'EX', TTL_S]],
    ]);
    reply = [401, '{"error":"bad token secret"}'];
    await assert.rejects(store.get('anna'), (e) => e.message === 'store: HTTP 401');
    reply = null;
    await assert.rejects(post(url, 'secret', ['GETEX', 'k'], 50), /no answer in 50 ms/);
  } finally {
    https.request = real;
    server.close();
    if (server.closeAllConnections) server.closeAllConnections();
  }
});
