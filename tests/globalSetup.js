/**
 * Jest global setup: runs once per `jest` invocation.
 *  1. Loads the environment (tests/.env, then ../infra/.env; real environment variables win).
 *  2. Checks that the instance answers and runs the pinned Vikunja version.
 *  3. Signs in the permanent users A and B once and stores their tokens in .runtime-tokens.json,
 *     so that tests reuse them (QAP section 4: authentication budget).
 * Passwords and tokens are never printed.
 */
const fs = require('fs');
const path = require('path');
const axios = require('axios');
const dotenv = require('dotenv');

const EXPECTED_VERSION = process.env.VIKUNJA_EXPECTED_VERSION || 'v2.8.0';

module.exports = async () => {
  dotenv.config({ path: path.resolve(__dirname, '.env') });
  dotenv.config({ path: path.resolve(__dirname, '..', 'infra', '.env') });

  const baseUrl = (process.env.VIKUNJA_BASE_URL || 'http://localhost:3456').replace(/\/+$/, '');
  const http = axios.create({ baseURL: baseUrl, validateStatus: () => true, timeout: 30000 });

  let info;
  try {
    info = await http.get('/api/v1/info');
  } catch (e) {
    throw new Error(`Vikunja is not reachable at ${baseUrl} (${e.code || e.message}). Start the stack: docker compose --env-file .env up -d (folder infra).`);
  }
  if (info.status !== 200) throw new Error(`GET /api/v1/info answered ${info.status}`);
  if (info.data.version !== EXPECTED_VERSION) {
    throw new Error(`Expected Vikunja ${EXPECTED_VERSION} but the instance reports ${info.data.version}. The requirements are pinned to one version (BRD 1.0).`);
  }

  // Authentication is limited to 10 calls per minute per IP: on HTTP 429 wait for Retry-After and try again.
  const signIn = async (who, username, password) => {
    for (let attempt = 1; attempt <= 3; attempt++) {
      const res = await http.post('/api/v1/login', { username, password });
      if (res.status === 429 && attempt < 3) {
        const wait = Math.min(Number(res.headers['retry-after'] || 60) + 1, 75);
        console.log(`[globalSetup] sign-in of user ${who} rate limited (HTTP 429), waiting ${wait} s before retrying`);
        await new Promise((resolve) => setTimeout(resolve, wait * 1000));
        continue;
      }
      return res;
    }
  };

  // The authentication gate (helpers/authGate.ts) counts sign-ins per minute in this file; a new run starts clean
  // except for what really happened in the last minute (a previous run may have just signed in).
  const gateFile = path.resolve(__dirname, '.auth-calls.json');
  let gateCalls = [];
  try { gateCalls = JSON.parse(fs.readFileSync(gateFile, 'utf8')).filter((t) => Date.now() - t < 60000); } catch { /* none */ }
  // Wait for headroom: the server allows 10 authentication calls per minute per IP and the framework keeps 4 in reserve
  // for the suites (this start needs 2), so a run started right after another one never trips the limit.
  while (gateCalls.filter((t) => Date.now() - t < 60000).length > 4) {
    await new Promise((resolve) => setTimeout(resolve, 2000));
  }
  const noteCall = () => { gateCalls.push(Date.now()); fs.writeFileSync(gateFile, JSON.stringify(gateCalls)); };

  const tokens = {};
  for (const who of ['A', 'B']) {
    const username = process.env[`VIKUNJA_USER_${who}_NAME`];
    const password = process.env[`VIKUNJA_USER_${who}_PASSWORD`];
    if (!username || !password) throw new Error(`VIKUNJA_USER_${who}_NAME and VIKUNJA_USER_${who}_PASSWORD must be set (see infra/.env.example).`);
    noteCall();
    const res = await signIn(who, username, password);
    if (res.status !== 200 || !res.data.token) {
      throw new Error(`Sign-in of user ${who} failed with HTTP ${res.status}${res.data && res.data.code ? ` (code ${res.data.code})` : ''}.`);
    }
    const claims = JSON.parse(Buffer.from(res.data.token.split('.')[1], 'base64url').toString('utf8'));
    tokens[who] = {
      token: res.data.token, username: claims.username, id: claims.id, exp: claims.exp,
      iat: claims.iat,
      signIn: {
        status: res.status, at: new Date().toISOString(),
        // Attributes of the refresh cookie without its value (SRS-F-018.2).
        cookies: (res.headers['set-cookie'] || []).map((c) => { const [pair, ...attrs] = c.split(';'); return { name: pair.split('=')[0], attributes: attrs.map((a) => a.trim()) }; }),
      },
    };
  }

  fs.writeFileSync(path.resolve(__dirname, '.runtime-tokens.json'), JSON.stringify({ baseUrl, createdAt: Date.now(), users: tokens }));
};
