'use strict';
// Sends skill-package/ to Amazon, so that nobody pastes it in the console: the manifest (the store's
// texts, icons and endpoint), then the interaction model. Only the skill's development version changes;
// nothing is submitted for certification.
//
//   ASK_SKILL_ID, ASK_REFRESH_TOKEN   see "Deploy the phrases by themselves" in the README
//   ASK_BIN                           the ask-cli executable, "ask" by default

const { execFileSync } = require('child_process');
const path = require('path');

const PACKAGE = path.join(__dirname, '../skill-package');
const LOCALE = 'it-IT';

/** ask-cli exits 0 when it fails, so the answer is read: anything but a 2xx is an error. */
function parse(output) {
  let r;
  try { r = JSON.parse(output); } catch (e) { throw new Error(`ask-cli: ${output.trim().slice(0, 600)}`); }
  if (!(r.statusCode >= 200 && r.statusCode < 300)) throw new Error(`Amazon answered ${r.statusCode}: ${JSON.stringify(r.body).slice(0, 600)}`);
  return r.body;
}

/** The last update of one part of the skill: true when done, false while it runs, an error when it failed. */
function finished(status, part) {
  const found = part === 'manifest' ? status.manifest : (status.interactionModel || {})[LOCALE];
  const last = found && found.lastUpdateRequest;
  if (!last || last.status === 'IN_PROGRESS') return false;
  if (last.status === 'SUCCEEDED') return true;
  throw new Error(`${part}: ${last.status} ${JSON.stringify(last.errors || [])}`);
}

async function deploy({ skillId, smapi, sleep = (ms) => new Promise((r) => setTimeout(r, ms)), log = console.log, tries = 60 }) {
  const wait = async (part) => {
    for (let i = 0; i < tries; i += 1) {
      await sleep(5000); // also before the first look: the status may still be the previous update's
      if (finished(smapi('get-skill-status', '--skill-id', skillId), part)) return log(`${part}: done`);
    }
    throw new Error(`${part}: still in progress, look in the console`);
  };
  smapi('update-skill-manifest', '--skill-id', skillId, '--stage', 'development', '--manifest', `file:${PACKAGE}/skill.json`);
  await wait('manifest');
  smapi('set-interaction-model', '--skill-id', skillId, '--stage', 'development', '--locale', LOCALE,
    '--interaction-model', `file:${PACKAGE}/interactionModels/custom/${LOCALE}.json`);
  await wait('model');
}

function askCli(...args) {
  // ask-cli reads its login from the environment only when these are set too; none of them is used here.
  const unused = { AWS_ACCESS_KEY_ID: 'unused', AWS_SECRET_ACCESS_KEY: 'unused', ASK_VENDOR_ID: 'unused' };
  return parse(execFileSync(process.env.ASK_BIN || 'ask', ['smapi', ...args, '--full-response'],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, ...unused } }));
}

if (require.main === module) {
  const { ASK_SKILL_ID: skillId, ASK_REFRESH_TOKEN: token } = process.env;
  if (!skillId || !token) { console.error('ASK_SKILL_ID and ASK_REFRESH_TOKEN are required'); process.exit(1); }
  deploy({ skillId, smapi: askCli }).catch((e) => { console.error(e.message); process.exit(1); });
}
module.exports = { askCli, deploy, finished, parse };
