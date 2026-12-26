'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { deploy, finished, parse } = require('../scripts/deploy-skill');
const { validate } = require('../scripts/validate-skill');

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

test('the validation waits, and fails on a required check only', async () => {
  const run = (result, status = 'SUCCESSFUL') => {
    const answers = [{ id: 'v' }, { status: 'IN_PROGRESS' }, { status, result }];
    return validate({ skillId: 'x', smapi: () => answers.shift(), sleep: async () => {} });
  };
  const check = (importance, status) => ({ importance, status, title: 'Icon' });
  assert.strictEqual((await run({ validations: [check('REQUIRED', 'SUCCESSFUL')] })).ok, true);
  const optional = await run({ validations: [check('RECOMMENDED', 'FAILED')] });
  assert.strictEqual(optional.ok, true);
  assert.match(optional.lines.join('\n'), /0 of 1[\s\S]*RECOMMENDED FAILED: Icon/);
  assert.strictEqual((await run({ validations: [check('REQUIRED', 'FAILED')] })).ok, false);
  assert.strictEqual((await run(undefined, 'FAILED')).ok, false);
});
