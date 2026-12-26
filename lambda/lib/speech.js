'use strict';
// The sentences. Everything here is plain text: index.js escapes it for SSML.

const { contains, fold, where } = require('./areas');
const { say } = require('./dates');
const { spoken } = require('./names');

// cragcast's reason codes, in the words of its page (web/src/lib/text.ts).
const REASON_IT = {
  'rain forecast during the day': 'pioggia prevista durante il giorno',
  'strong wind': 'vento forte',
  'rock may still be wet from recent rain': 'roccia forse ancora bagnata dalla pioggia recente',
  'cold': 'freddo',
  'hot on a sunny wall': 'caldo su parete al sole',
  'thunderstorm forecast': 'temporale previsto',
  'unstable air: storms can build': "aria instabile, si possono formare temporali",
  'some instability: storms possible': "un po' di instabilità, temporali possibili",
  'fresh snow at the top': 'neve fresca in cima',
  'ice likely: rain, then frost at the top': 'probabile ghiaccio in cima',
  'strong gusts at the top': 'raffiche forti in cima',
  'windy at the top': 'vento in cima',
  'rock and cables may still be wet from recent rain': 'roccia e cavi forse ancora bagnati dalla pioggia recente',
  'cold at the top': 'freddo in cima',
  'hot: the cables burn in the sun': 'caldo, i cavi scottano al sole',
  'short day: little light for the route': "giornata corta, poca luce per l'itinerario",
};
const VERDICT_IT = { GO: 'si va', MAYBE: 'forse', NO_GO: 'no' };
const UNMAPPED = 'wall aspect not mapped';
const STALE_HOURS = 12;

const capital = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const list = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} e ${xs[xs.length - 1]}`);
const reasons = (d) => d.reasons.filter((r) => !r.startsWith(UNMAPPED)).map((r) => REASON_IT[r] || r);
const crags = (n) => (n === 1 ? 'una falesia' : `${n} falesie`);

function commonReason(days) {
  const count = new Map();
  for (const d of days) for (const r of reasons(d)) count.set(r, (count.get(r) || 0) + 1);
  const top = [...count].sort((a, b) => b[1] - a[1])[0];
  return top ? top[0] : null;
}

/** Which "go" crags to name first: a known aspect, then the drier ground, then the warmer day. */
function best(items, day) {
  const rank = (c) => [c.aspect ? 0 : 1, c.days[day].weather.rainLast48hMm, -c.days[day].weather.maxTemperatureC];
  const sorted = items.slice().sort((a, b) => {
    const [x, y] = [rank(a), rank(b)];
    return x[0] - y[0] || x[1] - y[1] || x[2] - y[2] || a.name.localeCompare(b.name, 'it');
  });
  const seen = new Set();
  // OSM can map a crag twice, with the name punctuated differently.
  return sorted.filter((c) => !seen.has(fold(spoken(c.name))) && seen.add(fold(spoken(c.name))));
}

function weather(d) {
  const w = d.weather;
  const rain = Math.round(w.rainDuringDayMm);
  const t = Math.round(w.maxTemperatureC);
  const degrees = `${t < 0 ? `meno ${-t}` : t} ${Math.abs(t) === 1 ? 'grado' : 'gradi'}`;
  return `Massima ${degrees}, ${rain < 1 ? 'niente pioggia di rilievo' : `${rain} ${rain === 1 ? 'millimetro' : 'millimetri'} di pioggia`}.`;
}

/** One crag on one day: "Corna di Medale: si va. Massima 10 gradi, …" */
function crag(c, day) {
  const d = c.days[day];
  const why = reasons(d);
  return `${spoken(c.name)}: ${VERDICT_IT[d.verdict]}${why.length ? `, ${list(why)}` : ''}. ${weather(d)}`;
}

/** All the crags of an area on one day. */
function area(data, a, day, now) {
  const here = data.crags.filter((c) => contains(a, c));
  const open = `${capital(say(day, now))}, ${where(a)}`;
  if (here.length === 0) return `${open}, non ho falesie.`;
  if (here.length === 1) {
    const text = crag(here[0], day);
    return `${open}. ${text}${here[0].aspect ? '' : " Non so com'è esposta la parete: la considero in ombra."}`;
  }
  const of = (v) => here.filter((c) => c.days[day].verdict === v);
  const [go, maybe, no] = [of('GO'), of('MAYBE'), of('NO_GO')];
  const why = commonReason([...maybe, ...no].map((c) => c.days[day]));
  if (go.length === 0) {
    const rest = maybe.length ? `Forse in ${crags(maybe.length)}` : 'Sono tutte da evitare';
    return `${open}, nessuna delle ${here.length} falesie è un sì. ${rest}.${why ? ` Il motivo più comune: ${why}.` : ''}`;
  }
  const others = [maybe.length && `forse in ${maybe.length}`, no.length && `no in ${no.length}`].filter(Boolean);
  const count = go.length === here.length ? `si va in tutte le ${here.length} falesie` : `si va in ${crags(go.length)} su ${here.length}`;
  const names = best(go, day).slice(0, 3)
    .map((c) => spoken(c.name) + (a.kind === 'municipality' || !c.municipality ? '' : `, a ${spoken(c.municipality)}`));
  return `${open}, ${count}${others.length ? `, ${others.join(', ')}` : ''}.`
    + ` ${names.length === 1 ? 'Quella buona' : 'Per esempio'}: ${names.join('; ')}.`
    + `${go.length < here.length / 2 && why ? ` Per le altre pesa soprattutto: ${why}.` : ''}`;
}

/** The via ferratas; cragcast has them for Lombardy only. */
function ferrate(data, day, now) {
  const all = data.ferrate || [];
  const open = `${capital(say(day, now))}, vie ferrate in Lombardia`;
  const go = all.filter((f) => f.days[day].verdict === 'GO');
  const maybe = all.filter((f) => f.days[day].verdict === 'MAYBE');
  const why = commonReason(all.filter((f) => f.days[day].verdict !== 'GO').map((f) => f.days[day]));
  const because = why ? ` Il motivo più comune: ${why}.` : '';
  if (go.length === 0) return `${open}: nessun sì su ${all.length}${maybe.length ? `, forse ${maybe.length}` : ''}.${because}`;
  const names = [...new Set(go.map((f) => spoken(f.name)))].sort((a, b) => a.localeCompare(b, 'it')).slice(0, 3);
  return `${open}: si va in ${go.length} su ${all.length}, forse in ${maybe.length}. Per esempio: ${names.join('; ')}.`;
}

/** What a comparison or a "why" is about: the crags of a place, or the via ferratas. */
const subject = (data, a) => (a ? { items: data.crags.filter((c) => contains(a, c)), place: where(a) }
  : { items: data.ferrate || [], place: 'per le vie ferrate in Lombardia' });

/** The day with the most "go", then the most "maybe". { day, text }: the verdicts are cragcast's, only counted here. */
function bestDay({ items, place }, days, now) {
  const n = (day, v) => items.filter((c) => c.days[day].verdict === v).length;
  const ranked = days.map((day) => ({ day, go: n(day, 'GO'), maybe: n(day, 'MAYBE') }))
    .sort((a, b) => b.go - a.go || b.maybe - a.maybe || (a.day < b.day ? -1 : 1));
  const top = ranked[0];
  const near = (d) => say(d, now).split(',')[0];
  if (top.go + top.maybe === 0) {
    const why = commonReason(items.flatMap((c) => days.map((d) => c.days[d])));
    return { day: top.day, text: `${capital(place)}, nei giorni che vedo è tutto da evitare.${why ? ` Il motivo più comune: ${why}.` : ''}` };
  }
  const score = (r) => (items.length === 1 ? VERDICT_IT[r.go ? 'GO' : r.maybe ? 'MAYBE' : 'NO_GO']
    : r.go ? `si va in ${r.go} su ${items.length}` : r.maybe ? `nessun sì, forse in ${r.maybe} su ${items.length}` : 'tutto da evitare');
  const same = ranked.filter((r) => r.go === top.go && r.maybe === top.maybe);
  const rest = ranked.filter((r) => !same.includes(r));
  const head = same.length > 1 ? `${list(same.map((r) => near(r.day)))} si equivalgono: ${score(top)}.`
    : `${top.go ? 'il giorno migliore' : 'il meno peggio'} è ${say(top.day, now)}: ${score(top)}.`;
  const why = commonReason(rest.flatMap((r) => items.map((c) => c.days[r.day]).filter((d) => d.verdict !== 'GO')));
  return {
    day: top.day,
    text: [`${capital(place)}, ${head}`, ...rest.map((r) => `${capital(near(r.day))}: ${score(r)}.`), rest.length && why ? `Pesa soprattutto: ${why}.` : '']
      .filter(Boolean).join(' '),
  };
}

/** What keeps the others from being a "go", most common first. */
function why({ items, place }, day, now) {
  const open = `${capital(say(day, now))}, ${place}`;
  const held = items.map((c) => c.days[day]).filter((d) => d.verdict !== 'GO');
  if (held.length === 0) return `${open}, ${items.length === 1 ? 'è un sì' : 'sono tutte un sì'}: non pesa niente.`;
  const count = new Map();
  for (const d of held) for (const r of reasons(d)) count.set(r, (count.get(r) || 0) + 1);
  const top = [...count].sort((a, b) => b[1] - a[1]).slice(0, 3);
  if (top.length === 0) return `${open}, i dati non dicono il motivo.`;
  if (items.length === 1) return `${open}: ${list(top.map(([r]) => r))}.`;
  return `${open}, ${held.length} su ${items.length} non ${held.length === 1 ? 'è un sì' : 'sono un sì'}: ${top.map(([r, n]) => `${r}, in ${n}`).join('; ')}.`;
}

/** A warning when the data is old, or ''. */
function staleness(data, now) {
  const hours = Math.floor((now - new Date(data.generatedAt)) / 3600000);
  return hours >= STALE_HOURS ? `Attenzione, i dati sono di ${hours} ore fa.` : '';
}

module.exports = { REASON_IT, area, bestDay, crag, ferrate, staleness, subject, why, list };
