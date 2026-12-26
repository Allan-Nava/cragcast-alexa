'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { places } = require('../scripts/build-areas');

const PUBLIC = path.join(__dirname, '../public');
const pages = Object.fromEntries(fs.readdirSync(PUBLIC).filter((f) => f.endsWith('.html')).map((f) => [f === 'index.html' ? '/' : `/${f.slice(0, -5)}`, fs.readFileSync(path.join(PUBLIC, f), 'utf8')]));
const ids = (html) => [...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);

test('every link inside the site leads somewhere, and no id is used twice', () => {
  for (const [name, html] of Object.entries(pages)) {
    assert.strictEqual(new Set(ids(html)).size, ids(html).length, `${name}: an id twice`);
    for (const [, url] of html.matchAll(/(?:href|src)="([/#][^"]*)"/g)) {
      const [target, hash] = url.split('#');
      const page = target === '' ? html : pages[target];
      if (!page) assert.ok(fs.existsSync(path.join(PUBLIC, target)), `${name}: ${url}`);
      if (hash) assert.ok(ids(page).includes(hash), `${name}: ${url}`);
    }
  }
});

test('the pages share the header, and the search knows the skill\'s places', () => {
  const header = (html) => html.slice(html.indexOf('<header'), html.indexOf('</header>')).replace(/ aria-current="page"/, '');
  for (const html of Object.values(pages)) assert.strictEqual(header(html), header(pages['/']));
  const areas = require('../lambda/areas.json');
  assert.deepStrictEqual(require('../public/places.json'), JSON.parse(JSON.stringify(places(areas))));
});
