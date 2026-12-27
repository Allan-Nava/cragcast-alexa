// The skill as a Vercel function: https://<project>.vercel.app/api/alexa
//
// ALEXA_SKILL_ID  required: only this skill is answered
// SKILL_CONFIG    optional: what lambda/config.json holds, as JSON, kept out of the repository
// KV_REST_API_URL, KV_REST_API_TOKEN
//                 optional: the database of the places to remember, set by Vercel's Upstash integration

import skill from '../lambda/index.js';
import storage from '../lambda/lib/store.js';
import verifier from '../lambda/lib/verify.js';

const config = process.env.SKILL_CONFIG ? { home: null, ...JSON.parse(process.env.SKILL_CONFIG) } : undefined;
const store = storage.createStore({ url: process.env.KV_REST_API_URL, token: process.env.KV_REST_API_TOKEN });
const handler = skill.createHandler({ ...(config && { config }), store });
const verify = verifier.createVerifier({ skillId: process.env.ALEXA_SKILL_ID });

export default {
  async fetch(request) {
    if (request.method !== 'POST') return new Response('Alexa only.\n', { status: 405, headers: { allow: 'POST' } });
    let event;
    try {
      event = await verify(await request.text(), (name) => request.headers.get(name));
    } catch (e) {
      console.warn(`refused: ${e.message}`);
      return new Response('Bad request\n', { status: 400 });
    }
    return Response.json(await handler(event));
  },
};
