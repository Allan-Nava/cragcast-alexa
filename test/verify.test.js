'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { createSign } = require('crypto');
const tls = require('tls');
const { chainUrl, createVerifier, signingCertificate } = require('../lambda/lib/verify');

// A certificate authority of our own, made with openssl for this run.
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'alexa-'));
test.after?.(() => fs.rmSync(dir, { recursive: true, force: true }));
const ssl = (...args) => execFileSync('openssl', args, { cwd: dir, stdio: 'pipe' });
const read = (f) => fs.readFileSync(path.join(dir, f), 'utf8');
const ca = (name) => ssl('req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', `${name}.key`, '-out', `${name}.pem`, '-days', '30', '-subj', `/CN=${name}`);
function leaf(name, host, by) {
  ssl('req', '-newkey', 'rsa:2048', '-nodes', '-keyout', `${name}.key`, '-out', `${name}.csr`, '-subj', `/CN=${name}`);
  fs.writeFileSync(path.join(dir, `${name}.ext`), `subjectAltName=DNS:${host}\nbasicConstraints=CA:FALSE\n`);
  ssl('x509', '-req', '-in', `${name}.csr`, '-CA', `${by}.pem`, '-CAkey', `${by}.key`, '-CAcreateserial', '-days', '10', '-extfile', `${name}.ext`, '-out', `${name}.pem`);
}
ca('root');
ca('stranger');
leaf('alexa', 'echo-api.amazon.com', 'root');
leaf('other', 'example.com', 'root');
leaf('fake', 'echo-api.amazon.com', 'stranger');

const ID = 'amzn1.ask.skill.test';
const URL_OK = 'https://s3.amazonaws.com/echo.api/echo-api-cert.pem';
const now = Date.now();
const event = (over = {}) => JSON.stringify({ context: { System: { application: { applicationId: ID } } }, request: { type: 'LaunchRequest', timestamp: new Date(now).toISOString() }, ...over });

function call({ body = event(), sent = body, cert = 'alexa', key = cert, url = URL_OK, skillId = ID, clock = () => now, headers } = {}) {
  const signature = createSign('RSA-SHA256').update(body).sign(read(`${key}.key`), 'base64');
  const h = headers || { 'signature-256': signature, signaturecertchainurl: url };
  return createVerifier({ skillId, get: async () => read(`${cert}.pem`), roots: [read('root.pem')], clock })(sent, (n) => h[n]);
}

test('a genuine request passes', async () => {
  assert.strictEqual((await call()).request.type, 'LaunchRequest');
});

test('anything else is refused', async () => {
  await assert.rejects(call({ headers: {} }), /not signed/);
  await assert.rejects(call({ sent: event().replace('Launch', 'launch') }), /wrong signature/);
  await assert.rejects(call({ key: 'other' }), /wrong signature/);
  await assert.rejects(call({ cert: 'other' }), /not for echo-api/);
  await assert.rejects(call({ cert: 'fake' }), /trusted root/);
  await assert.rejects(call({ clock: () => now + 151000 }), /too old/);
  await assert.rejects(call({ clock: () => now + 40 * 86400000 }), /not valid now/);
  await assert.rejects(call({ body: event({ request: { type: 'LaunchRequest' } }) }), /too old/);
  await assert.rejects(call({ skillId: 'amzn1.ask.skill.mine' }), /another skill/);
  await assert.rejects(call({ skillId: null }), /ALEXA_SKILL_ID/);
});

test('the certificate comes from Amazon only', () => {
  for (const ok of [URL_OK, 'https://s3.amazonaws.com:443/echo.api/echo-api-cert.pem', 'https://s3.amazonaws.com/echo.api/../echo.api/echo-api-cert.pem', 'HTTPS://S3.amazonaws.com/echo.api/echo-api-cert.pem#x']) {
    assert.strictEqual(chainUrl(ok), URL_OK);
  }
  for (const bad of ['http://s3.amazonaws.com/echo.api/a.pem', 'https://notamazon.com/echo.api/a.pem', 'https://s3.amazonaws.com/EcHo.aPi/a.pem', 'https://s3.amazonaws.com/invalid.path/a.pem', 'https://s3.amazonaws.com:563/echo.api/a.pem', 'https://s3.amazonaws.com/echo.api/../x/a.pem', 'https://s3.amazonaws.com@evil.com/echo.api/a.pem']) {
    assert.throws(() => chainUrl(bad), /refused/, bad);
  }
});

test("Amazon's own chain, on a day it was valid", () => {
  // Public, from s3.amazonaws.com/echo.api: it ends in a cross-signature by a root no longer trusted.
  const pem = fs.readFileSync(path.join(__dirname, 'echo-api-cert-12.pem'), 'utf8');
  assert.match(signingCertificate(pem, Date.parse('2023-06-01'), tls.rootCertificates).subject, /echo-api\.amazon\.com/);
  assert.throws(() => signingCertificate(pem, Date.parse('2026-12-26'), tls.rootCertificates), /not valid now/);
});
