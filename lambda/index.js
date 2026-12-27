'use strict';
// The skill's entry point. No SDK: a request is JSON in, a response JSON out.

const { createLoader } = require('./lib/data');
const { AREAS, byId, fromSlot } = require('./lib/areas');
const dates = require('./lib/dates');
const speech = require('./lib/speech');

const REGIONS = AREAS.filter((a) => a.kind === 'region').map((a) => a.name);
const ASK = 'Di quale provincia o comune vuoi sapere?';
const MORE = 'Vuoi sapere altro?';
const WHICH = 'Per quale giorno, o per quale zona?';
const HELP = `Ti dico se si arrampica oggi, domani o dopodomani, in ${speech.list(REGIONS)}. `
  + 'Prova con: dove si arrampica domani in provincia di Lecco. Oppure: qual è il giorno migliore ad Arco. O ancora: come sono le ferrate. ';
const KEEP = 'Quale provincia o comune vuoi che ricordi?';
const HELP_KEEP = "Se mi dici: ricorda la provincia di Lecco, la prossima volta rispondo subito per quella zona. ";
const CREDITS = 'Falesie: © OpenStreetMap contributors (ODbL). Meteo: Open-Meteo.com (CC BY 4.0). '
  + 'Il giudizio è una stima: sul posto decidi tu.\nhttps://allan-nava.github.io/cragcast/';

const escape = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const ssml = (s) => ({ type: 'SSML', ssml: `<speak>${escape(s)}</speak>` });

/**
 * ask: a question, asked again when nobody answers.
 * more: a short question after an answer, for a follow-up; not asked again, so silence closes it.
 */
function reply(text, { ask, more = false, card = false, attributes = {} } = {}) {
  const response = { outputSpeech: ssml([text, ask, more && MORE].filter(Boolean).join(' ')), shouldEndSession: !ask && !more };
  if (ask) response.reprompt = { outputSpeech: ssml(ask) };
  if (card) response.card = { type: 'Simple', title: 'Meteo falesie', content: `${text}\n\n${CREDITS}` };
  return { version: '1.0', sessionAttributes: attributes, response };
}

/** An answer, and what a follow-up ("e domenica?") needs to know about it. */
const answer = (text, attributes) => reply(text, { card: true, more: true, attributes: { ...attributes, answered: true } });

function createHandler({ load = createLoader(), config = require('./config.json'), store = null, clock = () => new Date(), log = console.error } = {}) {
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

  const unknown = (heard, ask, attributes) => reply(`Non conosco falesie a ${heard}. Copro ${speech.list(REGIONS)}.`, { ask, attributes });

  /** The place this person asked to remember, else the configured one. The store failing only means asking. */
  async function home(user) {
    let id = null;
    if (store && user) {
      try {
        id = await store.get(user);
      } catch (e) {
        log(e);
      }
    }
    return byId.get(id) || byId.get(config.home);
  }

  /** "ricorda la provincia di Lecco"; after an answer, "ricorda questa zona". */
  async function remember(slots, session, user) {
    if (!store || !user) return reply('Questa versione della skill non può ricordare una zona.');
    const { heard, area: named } = fromSlot(slots.area);
    if (heard && !named) return unknown(heard, KEEP, { topic: 'remember' });
    // The place just talked about, unless it is the one already kept: then "cambia la mia zona" wants another.
    const last = !named && session.answered && byId.get(session.area);
    const area = named || (last && last !== await home(user) && last);
    if (!area) return reply('', { ask: KEEP, attributes: { topic: 'remember' } });
    try {
      await store.set(user, area.id);
    } catch (e) {
      log(e);
      return reply('Non riesco a salvare la tua zona in questo momento. Riprova tra poco.');
    }
    return reply(`Fatto. Quando non dici un luogo, rispondo per la tua zona: ${area.name}. Per cancellarla, di': dimentica la mia zona.`,
      { more: true, attributes: { area: area.id, answered: true } });
  }

  async function forget(user) {
    if (store && user) {
      try {
        await store.remove(user);
      } catch (e) {
        log(e);
        return reply('Non riesco a cancellare la tua zona in questo momento. Riprova tra poco.');
      }
    }
    return reply('Fatto, non ricordo nessuna zona per te.');
  }

  async function conditions(slots, session, now, user) {
    const dated = slots.date && slots.date.value;
    if (session.topic === 'remember' && !dated) return remember(slots, session, user); // the place it was waiting for
    if (session.topic === 'best') return bestDay(slots, session, now, user); // the same
    const { heard, area: named } = fromSlot(slots.area);
    // A follow-up ("e domenica?", "Lecco") keeps the half of the question already given.
    const value = dated || session.date;
    if (heard && !named) return unknown(heard, ASK, { date: value });
    const area = named || byId.get(session.area) || await home(user);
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

  async function bestDay(slots, session, now, user) {
    const { heard, area: named } = fromSlot(slots.area);
    const onFerrate = heard ? /ferrat/i.test(heard) : session.topic === 'ferrate';
    if (heard && !named && !onFerrate) return unknown(heard, ASK, { topic: 'best' });
    const area = onFerrate ? null : named || byId.get(session.area) || await home(user);
    if (!area && !onFerrate) return reply('', { ask: ASK, attributes: { topic: 'best' } });
    const data = await load(onFerrate ? 'Lombardia' : area.region);
    const days = dates.ahead(data.days, now);
    if (days.length === 0) return reply('Non ho ancora le previsioni per i prossimi giorni. Riprova più tardi.');
    const { day, text } = speech.bestDay(speech.subject(data, area), days, now);
    // The day named is the one a "perché?" or an "e a Bergamo?" is about.
    return answer([speech.staleness(data, now), text].filter(Boolean).join(' '), { ...(area ? { area: area.id } : { topic: 'ferrate' }), date: day });
  }

  /** "perché no?", about the answer just given. */
  async function why(session, now) {
    const area = session.topic === 'ferrate' ? null : byId.get(session.area);
    if (!area && session.topic !== 'ferrate') return reply('', { ask: ASK, attributes: session });
    const data = await load(area ? area.region : 'Lombardia');
    const text = overDays(data, session.date, now, (day) => speech.why(speech.subject(data, area), day, now));
    return text ? answer(text, session) : outOfRange(session);
  }

  /** "e domenica?", "e a Bergamo?": a place is always about crags, a day alone about the last topic. */
  async function followUp(slots, session, now, user) {
    const value = slots.date && slots.date.value;
    if (session.topic === 'ferrate' && value && !(slots.area && slots.area.value)) return ferrate(value, now);
    return conditions(slots, session, now, user);
  }

  async function route(event) {
    const { request } = event;
    const now = clock();
    const session = (event.session && event.session.attributes) || {};
    const system = (event.context && event.context.System) || {};
    const user = ((system.user || (event.session && event.session.user)) || {}).userId;
    if (request.type === 'LaunchRequest') {
      const area = await home(user);
      return area ? conditions({}, { area: area.id }, now) : reply('Ciao! Ti dico dove si arrampica domani.', { ask: ASK });
    }
    if (request.type !== 'IntentRequest') return { version: '1.0', response: {} }; // SessionEndedRequest takes no answer
    const slots = request.intent.slots || {};
    switch (request.intent.name) {
      case 'ConditionsIntent': return conditions(slots, session, now, user);
      case 'FollowUpIntent': return followUp(slots, session, now, user);
      case 'BestDayIntent': return bestDay(slots, session, now, user);
      case 'RememberIntent': return remember(slots, session, user);
      case 'ForgetIntent': return forget(user);
      case 'WhyIntent': return why(session, now);
      case 'FerrateIntent': return ferrate(slots.date && slots.date.value, now);
      case 'AMAZON.YesIntent': return reply('', { ask: session.answered ? WHICH : ASK, attributes: { ...session, answered: undefined } });
      case 'AMAZON.HelpIntent': return reply((HELP + (store ? HELP_KEEP : '')).trim(), { ask: ASK });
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
