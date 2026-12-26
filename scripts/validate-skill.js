'use strict';
// Runs Amazon's own pre-certification checks on the development version, the ones behind
// "Certification > Validation" in the console, and lists what does not pass. It submits nothing.
//
//   ASK_SKILL_ID, ASK_REFRESH_TOKEN, ASK_BIN   as in deploy-skill.js

const { askCli } = require('./deploy-skill');

const LOCALE = 'it-IT';

/** { failed, lines }: only a failed check marked REQUIRED stops a certification. */
function report(result) {
  const all = (result && result.validations) || [];
  const bad = all.filter((v) => v.status !== 'SUCCESSFUL');
  const line = (v) => `- ${v.importance || '?'} ${v.status}: ${v.title || ''} ${v.description || ''}`.trim();
  return { failed: bad.some((v) => v.importance === 'REQUIRED'), lines: [`${all.length - bad.length} of ${all.length} checks passed`, ...bad.map(line)] };
}

async function validate({ skillId, smapi, sleep = (ms) => new Promise((r) => setTimeout(r, ms)), tries = 60 }) {
  const { id } = smapi('submit-skill-validation', '--skill-id', skillId, '--stage', 'development', '--locales', LOCALE);
  for (let i = 0; i < tries; i += 1) {
    await sleep(5000);
    const r = smapi('get-skill-validations', '--skill-id', skillId, '--stage', 'development', '--validation-id', id);
    if (r.status === 'IN_PROGRESS') continue;
    const { failed, lines } = report(r.result);
    if (r.result && r.result.error) lines.push(`- ${r.result.error.code || ''} ${r.result.error.message || ''}`);
    return { ok: r.status === 'SUCCESSFUL' && !failed, lines: [`Amazon's validation: ${r.status}`, ...lines] };
  }
  throw new Error('validation: still in progress, look in the console');
}

if (require.main === module) {
  validate({ skillId: process.env.ASK_SKILL_ID, smapi: askCli })
    .then(({ ok, lines }) => { console.log(lines.join('\n')); if (!ok) process.exitCode = 1; })
    .catch((e) => { console.error(e.message); process.exit(1); });
}
module.exports = { report, validate };
