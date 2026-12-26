'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { build, diff, tooMany } = require('../scripts/build-areas');

const crag = (municipality, province = 'Lecco', provinceCode = 'LC') => ({ municipality, province, provinceCode });
const areas = (...crags) => JSON.parse(JSON.stringify(build([['Lombardia', { crags }]])));

test('a new, a gone and a renamed place are each named; the same list is silent', () => {
  const before = areas(crag('Barzio'), crag('Ballabio'));
  assert.deepStrictEqual(diff(before, areas(crag('Ballabio'), crag('Barzio'))), []);
  assert.deepStrictEqual(diff(before, areas(crag('Barzio'), crag('Canzo', 'Como', 'CO'))),
    ['new: Canzo (m-CO-canzo)', 'new: Como (p-CO)', 'gone: Ballabio (m-LC-ballabio)']);
  assert.deepStrictEqual(diff(before, before.map((a) => (a.id === 'p-LC' ? { ...a, synonyms: ['x'] } : a))), ['changed: Lecco (p-LC)']);
});

test('many places gone at once are refused', () => {
  const before = Array.from({ length: 100 }, (_, i) => ({ id: `${i}`, name: `${i}` }));
  assert.strictEqual(tooMany(before, diff(before, before.slice(5))), false);
  assert.strictEqual(tooMany(before, diff(before, before.slice(6))), true);
});
