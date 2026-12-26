'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { deploy, finished, parse } = require('../scripts/deploy-skill');

const done = { manifest: { lastUpdateRequest: { status: 'SUCCEEDED' } }, interactionModel: { 'it-IT': { lastUpdateRequest: { status: 'SUCCEEDED' } } } };

test('the manifest first, then the model, each waited for', async () => {
  const calls = [];
  const running = { manifest: { lastUpdateRequest: { status: 'IN_PROGRESS' } } };
  let looks = 0;
  const smapi = (name) => { calls.push(name); return name === 'get-skill-status' && (looks += 1) === 1 ? running : done; };
  await deploy({ skillId: 'x', smapi, sleep: async () => {}, log: () => {} });
  assert.deepStrictEqual(calls, ['update-skill-manifest', 'get-skill-status', 'get-skill-status', 'set-interaction-model', 'get-skill-status']);
  await assert.rejects(deploy({ skillId: 'x', smapi: () => running, sleep: async () => {}, tries: 2 }), /still in progress/);
});

test('a failure of Amazon or of ask-cli is a failure', () => {
  assert.throws(() => parse('[Error]: {"message": "x"}'), /ask-cli/);
  assert.throws(() => parse('{"statusCode": 401, "body": {}}'), /401/);
  assert.deepStrictEqual(parse('{"statusCode": 202, "body": {"a": 1}}'), { a: 1 });
  assert.throws(() => finished({ interactionModel: { 'it-IT': { lastUpdateRequest: { status: 'FAILED', errors: [{ message: 'bad sample' }] } } } }, 'model'), /bad sample/);
});
