'use strict';
// cragcast's published data: one JSON file per region, rebuilt every three hours.
// https rather than fetch: it works on every Node the tests cover.

const https = require('https');
const zlib = require('zlib');

const BASE = 'https://allan-nava.github.io/cragcast/data/';
const FILES = {
  'Lombardia': 'conditions.json',
  'Piemonte': 'conditions-piemonte.json',
  'Trentino-Alto Adige': 'conditions-trentino-alto-adige.json',
};
const FRESH_MS = 10 * 60 * 1000; // GitHub Pages' own max-age
const TIMEOUT_MS = 5000; // Alexa gives a skill about eight seconds in all

function getJson(url, timeoutMs = TIMEOUT_MS) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, { headers: { 'accept-encoding': 'gzip', 'user-agent': 'cragcast-alexa' } }, (res) => {
      if (res.statusCode !== 200) {
        res.resume();
        reject(new Error(`${url}: HTTP ${res.statusCode}`));
        return;
      }
      const body = res.headers['content-encoding'] === 'gzip' ? res.pipe(zlib.createGunzip()) : res;
      const chunks = [];
      body.on('data', (c) => chunks.push(c));
      body.on('error', reject);
      res.on('error', reject);
      body.on('end', () => {
        try {
          resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
        } catch (e) {
          reject(e);
        }
      });
    });
    // A deadline for the whole answer, not only for a silent socket.
    const timer = setTimeout(() => req.destroy(new Error(`${url}: no answer in ${timeoutMs} ms`)), timeoutMs);
    req.on('close', () => clearTimeout(timer));
    req.on('error', reject);
  });
}

/** A loader that keeps each region in memory between two calls of a warm Lambda. */
function createLoader(get = getJson, clock = Date.now) {
  const cache = new Map();
  return async function load(region) {
    const hit = cache.get(region);
    if (hit && clock() - hit.at < FRESH_MS) return hit.data;
    try {
      const data = await get(BASE + FILES[region]);
      cache.set(region, { at: clock(), data });
      return data;
    } catch (e) {
      if (hit) return hit.data; // old data beats none; speech.staleness says how old
      throw e;
    }
  };
}

module.exports = { BASE, FILES, getJson, createLoader };
