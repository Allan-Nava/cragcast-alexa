'use strict';
// The one thing the skill keeps: the place a person asked it to remember. An Upstash Redis database over
// its REST API, so no dependency. The key is a hash of Alexa's user ID, the value is an id of areas.json.

const https = require('https');
const { createHash } = require('crypto');

const TTL_S = 365 * 24 * 3600; // from the last time it was used: a place nobody asks about goes by itself
const TIMEOUT_MS = 1500; // with data.js's five seconds it stays within Alexa's eight

function post(url, token, command, timeoutMs = TIMEOUT_MS) {
  return new Promise((resolve, reject) => {
    const req = https.request(url, { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' } }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('error', reject);
      res.on('end', () => {
        // The answer is never put in the message: it goes to the logs.
        if (res.statusCode !== 200) return reject(new Error(`store: HTTP ${res.statusCode}`));
        try {
          return resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')).result);
        } catch (e) {
          return reject(new Error('store: not JSON'));
        }
      });
    });
    const timer = setTimeout(() => req.destroy(new Error(`store: no answer in ${timeoutMs} ms`)), timeoutMs);
    req.on('close', () => clearTimeout(timer));
    req.on('error', reject);
    req.end(JSON.stringify(command));
  });
}

const key = (userId) => `home:${createHash('sha256').update(userId).digest('hex')}`;

/** null without a database: the skill then remembers nothing, and says so when asked to. */
function createStore({ url, token, send = post } = {}) {
  if (!url || !token) return null;
  const run = (...command) => send(url, token, command);
  return {
    get: (userId) => run('GETEX', key(userId), 'EX', TTL_S),
    set: (userId, area) => run('SET', key(userId), area, 'EX', TTL_S),
    remove: (userId) => run('DEL', key(userId)),
  };
}

module.exports = { TTL_S, createStore, key, post };
