'use strict';
// What AMAZON.DATE sends, turned into days the data has. Days are YYYY-MM-DD in Italy.

const DAY_MS = 86400000;

const toUtc = (day) => new Date(`${day}T00:00:00Z`);
const addDays = (day, n) => new Date(toUtc(day).getTime() + n * DAY_MS).toISOString().slice(0, 10);

/** Today in Italy, wherever the Lambda runs. */
function today(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

/** The days still worth proposing: from 3 pm in Italy, today is not one of them. */
function ahead(available, now) {
  const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Rome', hour: '2-digit', hourCycle: 'h23' }).format(now));
  const first = hour >= 15 ? addDays(today(now), 1) : today(now);
  return available.filter((d) => d >= first);
}

/** Saturday and Sunday of an ISO week. */
function weekend(year, week) {
  const jan4 = `${year}-01-04`; // always in ISO week 1
  const monday = addDays(jan4, -((toUtc(jan4).getUTCDay() + 6) % 7) + (week - 1) * 7);
  return [addDays(monday, 5), addDays(monday, 6)];
}

/**
 * The days a request is about. No date means tomorrow, the question cragcast answers.
 * { asked, days }: the days asked for, and those of them the data has; null when the
 * value is not a day or a weekend.
 */
function resolve(value, now, available) {
  let asked;
  if (!value) asked = [addDays(today(now), 1)];
  else if (value === 'PRESENT_REF') asked = [today(now)];
  else if (/^\d{4}-\d{2}-\d{2}$/.test(value)) asked = [value];
  else {
    const m = value.match(/^(\d{4})-W(\d{1,2})-WE$/);
    if (!m) return null;
    asked = weekend(Number(m[1]), Number(m[2])).filter((d) => d >= today(now));
  }
  return { asked, days: asked.filter((d) => available.includes(d)) };
}

/** "domani, domenica 27 dicembre" */
function say(day, now) {
  const long = new Intl.DateTimeFormat('it-IT', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' })
    .format(toUtc(day)).replace(/ 1 /, ' primo ');
  const t = today(now);
  const near = { [t]: 'oggi', [addDays(t, 1)]: 'domani', [addDays(t, 2)]: 'dopodomani' }[day];
  return near ? `${near}, ${long}` : long;
}

module.exports = { today, addDays, ahead, weekend, resolve, say };
