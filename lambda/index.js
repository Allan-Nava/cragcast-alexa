'use strict';
// The skill's entry point. No SDK: a request is JSON in, a response JSON out.

const { createLoader } = require('./lib/data');
const { AREAS, byId, fromSlot } = require('./lib/areas');
const dates = require('./lib/dates');
const speech = require('./lib/speech');

const REGIONS = AREAS.filter((a) => a.kind === 'region').map((a) => a.name);
const ASK = 'Di quale provincia o comune vuoi sapere?';
const HELP = `Ti dico se si arrampica oggi, domani o dopodomani, in ${speech.list(REGIONS)}. `
  + 'Prova con: dove si arrampica domani in provincia di Lecco. Oppure: come sono le ferrate. ';
const CREDITS = 'Falesie: © OpenStreetMap contributors (ODbL). Meteo: Open-Meteo.com (CC BY 4.0). '
  + 'Il giudizio è una stima: sul posto decidi tu.\nhttps://allan-nava.github.io/cragcast/';

const escape = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const ssml = (s) => ({ type: 'SSML', ssml: `<speak>${escape(s)}</speak>` });

/**
 * ask: a question, asked again when nobody answers.
 * listen: the microphone stays open for a follow-up, without a question: silence closes it.
 */
function reply(text, { ask, listen = false, card = false, attributes = {} } = {}) {
  const response = { outputSpeech: ssml(ask ? `${text} ${ask}`.trim() : text), shouldEndSession: !ask && !listen };
  if (ask) response.reprompt = { outputSpeech: ssml(ask) };
  if (card) response.card = { type: 'Simple', title: 'Meteo falesie', content: `${text}\n\n${CREDITS}` };
  return { version: '1.0', sessionAttributes: attributes, response };
}

/** An answer, and what a follow-up ("e domenica?") needs to know about it. */
const answer = (text, attributes) => reply(text, { card: true, listen: true, attributes: { ...attributes, answered: true } });

function createHandler({ load = createLoader(), config = require('./config.json'), clock = () => new Date(), log = console.error } = {}) {
  /** One paragraph per day asked, with what is missing said out loud. */
  function overDays(data, value, now, sentence) {
    const when = dates.resolve(value, now, data.days);
    if (!when || when.days.length === 0) return null;
    const missing = when.asked.filter((d) => !when.days.includes(d));
    return [
      speech.staleness(data, now),
      ...when.days.map(sentence),
      missing.length ? `Per ${speech.list(missing.map((d) => dates.say(d, now)))} non ho ancora i dati.` : '',
    ].filter(Boolean).join(' ');
  }

  const outOfRange = (attributes) => reply('Ho le previsioni solo per oggi, domani e dopodomani.', { ask: 'Per quale giorno?', attributes });

  async function favourites(value, now) {
    const wanted = new Set(config.favourites);
    if (wanted.size === 0) return reply('Non hai ancora falesie preferite. Si aggiungono nel file di configurazione della skill.');
    const found = new Map();
    let data;
    for (const region of REGIONS) {
      if (found.size === wanted.size) break;
      data = await load(region);
      for (const c of data.crags) if (wanted.has(c.id)) found.set(c.id, c);
    }
    const chosen = config.favourites.filter((id) => found.has(id)).map((id) => found.get(id));
    if (chosen.length === 0) return reply('Non trovo più le tue falesie preferite nei dati di cragcast.');
    const text = overDays(data, value, now, (day) => `Le tue falesie ${dates.say(day, now)}. ${chosen.map((c) => speech.crag(c, day)).join(' ')}`);
    return text ? answer(text, { topic: 'favourites', date: value }) : outOfRange({ topic: 'favourites' });
  }

  async function conditions(slots, session, now) {
    const { heard, area: named } = fromSlot(slots.area);
    // A follow-up ("e domenica?", "Lecco") keeps the half of the question already given.
    const value = (slots.date && slots.date.value) || session.date;
    if (heard && !named) {
      return reply(`Non conosco falesie a ${heard}. Copro ${speech.list(REGIONS)}.`, { ask: ASK, attributes: { date: value } });
    }
    const area = named || byId.get(session.area) || byId.get(config.home);
    if (!area) return reply('', { ask: ASK, attributes: { date: value } });
    const data = await load(area.region);
    const text = overDays(data, value, now, (day) => speech.area(data, area, day, now));
    return text ? answer(text, { area: area.id, date: value }) : outOfRange({ area: area.id });
  }

  async function ferrate(value, now) {
    const data = await load('Lombardia');
    const text = overDays(data, value, now, (day) => speech.ferrate(data, day, now));
    return text ? answer(text, { topic: 'ferrate', date: value }) : outOfRange({ topic: 'ferrate' });
  }

  /** "e domenica?", "e a Bergamo?": a place is always about crags, a day alone about the last topic. */
  async function followUp(slots, session, now) {
    const value = slots.date && slots.date.value;
    if (value && !(slots.area && slots.area.value)) {
      if (session.topic === 'ferrate') return ferrate(value, now);
      if (session.topic === 'favourites') return favourites(value, now);
    }
    return conditions(slots, session, now);
  }

  async function route(event) {
    const { request } = event;
    const now = clock();
    const session = (event.session && event.session.attributes) || {};
    if (request.type === 'LaunchRequest') {
      return byId.has(config.home) ? conditions({}, {}, now) : reply('Ciao! Ti dico dove si arrampica domani.', { ask: ASK });
    }
    if (request.type !== 'IntentRequest') return { version: '1.0', response: {} }; // SessionEndedRequest takes no answer
    const slots = request.intent.slots || {};
    switch (request.intent.name) {
      case 'ConditionsIntent': return conditions(slots, session, now);
      case 'FollowUpIntent': return followUp(slots, session, now);
      case 'FerrateIntent': return ferrate(slots.date && slots.date.value, now);
      case 'FavouritesIntent': return favourites(slots.date && slots.date.value, now);
      case 'AMAZON.HelpIntent': return reply(HELP.trim(), { ask: ASK });
      case 'AMAZON.NoIntent':
      case 'AMAZON.StopIntent':
      case 'AMAZON.CancelIntent':
      case 'AMAZON.NavigateHomeIntent': return reply('Buone scalate!');
      default:
        // After an answer the microphone also hears the room: say it once and close, no question.
        if (session.answered) return reply('Non ho capito.');
        return reply('Non ho capito.', { ask: ASK, attributes: session });
    }
  }

  return async function handler(event) {
    try {
      return await route(event);
    } catch (e) {
      log(e);
      return reply('Non riesco a leggere i dati di cragcast in questo momento. Riprova tra poco.');
    }
  };
}

exports.createHandler = createHandler;
exports.handler = createHandler();
