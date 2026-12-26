'use strict';
// Is a request really from Alexa? Amazon asks every skill served over HTTPS to check it:
// https://developer.amazon.com/en-US/docs/alexa/custom-skills/host-a-custom-skill-as-a-web-service.html

const https = require('https');
const tls = require('tls');
const { X509Certificate, createVerify } = require('crypto');

const SAN = 'echo-api.amazon.com';
const TOLERANCE_MS = 150 * 1000;
const MAX_CHAIN = 64 * 1024;

/** The normalised URL of the certificate chain, or an error: only Amazon's bucket is ever asked. */
function chainUrl(value) {
  const url = new URL(value); // resolves "..", drops :443
  if (url.protocol !== 'https:' || url.hostname !== 's3.amazonaws.com' || url.port !== ''
    || url.username || url.password || !url.pathname.startsWith('/echo.api/')) throw new Error(`certificate URL refused: ${value}`);
  url.hash = '';
  return url.href;
}

function download(url) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, (res) => {
      let text = '';
      if (res.statusCode !== 200) {
        res.resume();
        reject(new Error(`${url}: HTTP ${res.statusCode}`));
        return;
      }
      res.setEncoding('utf8');
      res.on('data', (c) => {
        text += c;
        if (text.length > MAX_CHAIN) req.destroy(new Error(`${url}: too long`));
      });
      res.on('end', () => resolve(text));
      res.on('error', reject);
    });
    req.setTimeout(3000, () => req.destroy(new Error(`${url}: no answer`)));
    req.on('error', reject);
  });
}

const issued = (cert, by) => cert.checkIssued(by) && by.ca && cert.verify(by.publicKey);

/** The signing certificate of a PEM chain that reaches a trusted root, or an error. */
function signingCertificate(pem, now, roots) {
  const chain = (pem.match(/-----BEGIN CERTIFICATE-----[\s\S]+?-----END CERTIFICATE-----/g) || []).map((c) => new X509Certificate(c));
  if (chain.length === 0) throw new Error('no certificate in the chain');
  const trusted = roots.map((r) => new X509Certificate(r)).filter((r) => now <= Date.parse(r.validTo));
  // Climb from the signing certificate and stop at the first one a trusted root vouches for: Amazon's
  // chain goes on past it, to a cross-signature by a root that trust stores have since dropped.
  for (let i = 0; ; i += 1) {
    const c = chain[i];
    if (now < Date.parse(c.validFrom) || now > Date.parse(c.validTo)) throw new Error(`certificate not valid now: ${c.subject}`);
    if (trusted.some((r) => r.fingerprint256 === c.fingerprint256 || issued(c, r))) break;
    if (i + 1 === chain.length) throw new Error('the chain does not reach a trusted root');
    if (!issued(c, chain[i + 1])) throw new Error('broken certificate chain');
  }
  if (!chain[0].checkHost(SAN)) throw new Error(`the certificate is not for ${SAN}`);
  return chain[0];
}

function createVerifier({ skillId, get = download, roots = tls.rootCertificates, clock = Date.now }) {
  const certificates = new Map();
  /** The parsed request when every check passes; throws otherwise. `header` reads a header by name. */
  return async function verify(body, header) {
    if (!skillId) throw new Error('ALEXA_SKILL_ID is not set');
    const signature = header('signature-256');
    const source = header('signaturecertchainurl');
    if (!signature || !source) throw new Error('not signed');
    const url = chainUrl(source);
    const now = clock();
    let cert = certificates.get(url);
    if (!cert || now > Date.parse(cert.validTo)) {
      cert = signingCertificate(await get(url), now, roots);
      certificates.set(url, cert);
    }
    if (!createVerify('RSA-SHA256').update(body, 'utf8').verify(cert.publicKey, signature, 'base64')) throw new Error('wrong signature');
    const event = JSON.parse(body);
    if (!(Math.abs(now - Date.parse(event.request.timestamp)) <= TOLERANCE_MS)) throw new Error('request too old');
    const system = event.context && event.context.System;
    const app = (system && system.application) || (event.session && event.session.application) || {};
    if (app.applicationId !== skillId) throw new Error('request for another skill');
    return event;
  };
}

module.exports = { chainUrl, signingCertificate, createVerifier };
