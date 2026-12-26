'use strict';
// Rebuilds lambda/areas.json and the AREA slot of the interaction model from cragcast's data,
// so that the places Alexa can hear and the places the code knows are the same list, and
// public/places.json, the same list for the guide's search.
//
//   npm run areas              writes the three files, and lists what changed
//   npm run areas -- --force   also when many places are gone at once

const fs = require('fs');
const path = require('path');
const { BASE, FILES, getJson } = require('../lambda/lib/data');
const { spoken } = require('../lambda/lib/names');
const { where } = require('../lambda/lib/areas');

const ROOT = path.join(__dirname, '..');
const MODEL = path.join(ROOT, 'skill-package/interactionModels/custom/it-IT.json');
const PLACES = path.join(ROOT, 'public/places.json');
const slug = (s) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const PROVINCE_SYNONYMS = { LC: ['lecchese'], BG: ['bergamasca'], BS: ['bresciano'], SO: ['valtellina'], VA: ['varesotto'], CO: ['comasco'], TO: ['torinese'], CN: ['cuneese'], BI: ['biellese'], VB: ['ossola', 'verbania'], BZ: ['alto adige', 'sudtirolo'], TN: ['trentino'] };

function build(files) {
  const areas = new Map();
  for (const [region, data] of files) {
    areas.set(`r-${slug(region)}`, { id: `r-${slug(region)}`, kind: 'region', name: region, region });
    for (const c of data.crags) {
      if (c.province) areas.set(`p-${c.provinceCode}`, { id: `p-${c.provinceCode}`, kind: 'province', name: c.province, code: c.provinceCode, region, synonyms: PROVINCE_SYNONYMS[c.provinceCode] });
    }
  }
  // "Lecco" alone means the province: it holds the town's crags too.
  const taken = new Set([...areas.values()].map((a) => slug(a.name)));
  for (const [region, data] of files) {
    for (const c of data.crags) {
      if (!c.municipality || taken.has(slug(c.municipality))) continue;
      const id = `m-${c.provinceCode}-${slug(c.municipality)}`;
      // South Tyrol's municipalities can carry two or three names in one: each is a way to say it.
      const names = spoken(c.municipality).split(', ');
      areas.set(id, { id, kind: 'municipality', name: names[0], osm: c.municipality, code: c.provinceCode, region, synonyms: names.length > 1 ? names.slice(1) : undefined });
    }
  }
  return [...areas.values()].sort((a, b) => (a.id < b.id ? -1 : 1));
}

/** What changed between two lists of areas, one line each; empty when they are the same. */
function diff(before, after) {
  const line = (a) => `${a.name} (${a.id})`;
  const index = (areas) => new Map(areas.map((a) => [a.id, a]));
  const [old, now] = [index(before), index(after)];
  return [
    ...after.filter((a) => !old.has(a.id)).map((a) => `new: ${line(a)}`),
    ...before.filter((a) => !now.has(a.id)).map((a) => `gone: ${line(a)}`),
    ...after.filter((a) => old.has(a.id) && JSON.stringify(a) !== JSON.stringify(old.get(a.id))).map((a) => `changed: ${line(a)}`),
  ];
}

/** More than one place in twenty gone looks like broken data, not like cragcast's usual changes. */
const tooMany = (before, changes) => changes.filter((c) => c.startsWith('gone: ')).length > before.length / 20;

/** What the guide's search needs: public/places.json. */
const places = (areas) => areas.map(({ id, kind, name, code, synonyms }) => ({ id, kind, name, code, synonyms, where: where({ kind, name, code }) }));

async function main() {
  const files = [];
  for (const [region, file] of Object.entries(FILES)) files.push([region, await getJson(BASE + file, 30000)]);
  const areas = build(files);
  const before = require('../lambda/areas.json');
  const changes = diff(before, JSON.parse(JSON.stringify(areas)));
  if (changes.length === 0) { console.log(`${areas.length} areas, nothing to change`); return; }
  console.log(changes.map((c) => `- ${c}`).join('\n'));
  if (tooMany(before, changes) && !process.argv.includes('--force')) {
    throw new Error('too many places gone at once: cragcast\'s data may be incomplete. Nothing written; --force writes anyway.');
  }
  fs.writeFileSync(path.join(ROOT, 'lambda/areas.json'), `${JSON.stringify(areas, null, 1)}\n`);
  fs.writeFileSync(PLACES, `${JSON.stringify(places(areas))}\n`);
  const model = JSON.parse(fs.readFileSync(MODEL, 'utf8'));
  model.interactionModel.languageModel.types.find((t) => t.name === 'AREA').values = areas.map((a) => ({
    id: a.id, name: { value: a.name, ...(a.synonyms ? { synonyms: a.synonyms } : {}) },
  }));
  fs.writeFileSync(MODEL, `${JSON.stringify(model, null, 2)}\n`);
  console.log(`${areas.length} areas: ${['region', 'province', 'municipality'].map((k) => `${areas.filter((a) => a.kind === k).length} ${k}`).join(', ')}`);
}

if (require.main === module) main().catch((e) => { console.error(e.message); process.exit(1); });
module.exports = { build, diff, places, tooMany };
