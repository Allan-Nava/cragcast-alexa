'use strict';
// Rebuilds lambda/areas.json and the AREA slot of the interaction model from cragcast's data,
// so that the places Alexa can hear and the places the code knows are the same list.
//
//   npm run areas

const fs = require('fs');
const path = require('path');
const { BASE, FILES, getJson } = require('../lambda/lib/data');
const { spoken } = require('../lambda/lib/names');

const ROOT = path.join(__dirname, '..');
const MODEL = path.join(ROOT, 'skill-package/interactionModels/custom/it-IT.json');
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

async function main() {
  const files = [];
  for (const [region, file] of Object.entries(FILES)) files.push([region, await getJson(BASE + file, 30000)]);
  const areas = build(files);
  fs.writeFileSync(path.join(ROOT, 'lambda/areas.json'), `${JSON.stringify(areas, null, 1)}\n`);
  const model = JSON.parse(fs.readFileSync(MODEL, 'utf8'));
  model.interactionModel.languageModel.types.find((t) => t.name === 'AREA').values = areas.map((a) => ({
    id: a.id, name: { value: a.name, ...(a.synonyms ? { synonyms: a.synonyms } : {}) },
  }));
  fs.writeFileSync(MODEL, `${JSON.stringify(model, null, 2)}\n`);
  console.log(`${areas.length} areas: ${['region', 'province', 'municipality'].map((k) => `${areas.filter((a) => a.kind === k).length} ${k}`).join(', ')}`);
}

if (require.main === module) main().catch((e) => { console.error(e); process.exit(1); });
module.exports = { build };
