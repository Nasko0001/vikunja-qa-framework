// Creates the two permanent test users (A and B) with neutral names and addresses, and records their credentials.
//
//   node create-test-users.mjs --env-file ../../infra/.env     local: updates the four VIKUNJA_USER_* entries of the file
//   node create-test-users.mjs --github-env                     CI: appends the entries to $GITHUB_ENV and masks the passwords
//
// Idempotent: when the users already exist and the recorded password still signs in, nothing is changed. Passwords are
// random, never printed and never written anywhere except the target above. Registration and sign-in are limited to
// 10 calls per minute per IP address; this script makes at most 4 (two registrations, two sign-ins).
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const value = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);

const baseUrl = (process.env.VIKUNJA_BASE_URL || 'http://localhost:3456').replace(/\/+$/, '');
const envFile = value('--env-file');
const toGithub = flag('--github-env');
if (!envFile && !toGithub) {
  console.error('usage: create-test-users.mjs --env-file <path> | --github-env');
  process.exit(2);
}

/** Current content of the env file as a map (empty when it does not exist). */
function readEnv(path) {
  const out = {};
  if (!path || !fs.existsSync(path)) return out;
  for (const line of fs.readFileSync(path, 'utf8').replace(/\r/g, '').split('\n')) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m) out[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
  return out;
}

async function post(path, body) {
  const res = await fetch(`${baseUrl}/api/v1${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return { status: res.status, body: await res.json().catch(() => ({})) };
}

const current = readEnv(envFile);
const result = {};
for (const who of ['A', 'B']) {
  const lower = who.toLowerCase();
  // Local runs keep fixed neutral names; CI runs use a short random suffix so that a re-used stack never collides.
  const username = current[`VIKUNJA_USER_${who}_NAME`]?.endsWith('@example.test') || /^qa_user_/.test(current[`VIKUNJA_USER_${who}_NAME`] || '')
    ? current[`VIKUNJA_USER_${who}_NAME`]
    : toGithub ? `qa_user_${lower}_${randomBytes(2).toString('hex')}` : `qa_user_${lower}`;
  let password = current[`VIKUNJA_USER_${who}_PASSWORD`] && /^qa_user_/.test(username) ? current[`VIKUNJA_USER_${who}_PASSWORD`] : '';

  // Already usable? Then keep it.
  if (password) {
    const login = await post('/login', { username, password });
    if (login.status === 200) { result[who] = { username, password, state: 'kept' }; continue; }
  }
  password = randomBytes(18).toString('base64url');
  const reg = await post('/register', { username, email: `${username}@example.test`, password });
  if (![200, 201].includes(reg.status)) {
    console.error(`registration of user ${who} (${username}) answered HTTP ${reg.status}: ${JSON.stringify(reg.body).slice(0, 200)}`);
    console.error('If the name is already taken by an account whose password is not recorded, remove the account or choose another name.');
    process.exit(1);
  }
  const login = await post('/login', { username, password });
  if (login.status !== 200) { console.error(`sign-in of the new user ${who} answered HTTP ${login.status}`); process.exit(1); }
  result[who] = { username, password, state: 'created' };
}

const entries = {};
for (const who of ['A', 'B']) {
  entries[`VIKUNJA_USER_${who}_NAME`] = result[who].username;
  entries[`VIKUNJA_USER_${who}_PASSWORD`] = result[who].password;
}

if (envFile) {
  const lines = fs.existsSync(envFile) ? fs.readFileSync(envFile, 'utf8').replace(/\r/g, '').split('\n') : [];
  const seen = new Set();
  const updated = lines.map((line) => {
    const m = line.match(/^([A-Z0-9_]+)=/);
    if (m && entries[m[1]] !== undefined) { seen.add(m[1]); return `${m[1]}=${entries[m[1]]}`; }
    return line;
  });
  for (const [k, v] of Object.entries(entries)) if (!seen.has(k)) updated.push(`${k}=${v}`);
  fs.writeFileSync(envFile, updated.join('\n').replace(/\n*$/, '\n'));
}
if (toGithub) {
  if (!process.env.GITHUB_ENV) { console.error('GITHUB_ENV is not set: --github-env works inside a GitHub Actions job only'); process.exit(1); }
  for (const [k, v] of Object.entries(entries)) {
    if (k.endsWith('_PASSWORD')) console.log(`::add-mask::${v}`);
    fs.appendFileSync(process.env.GITHUB_ENV, `${k}=${v}\n`);
  }
}
console.log(`user A: ${result.A.state} | user B: ${result.B.state} | names are neutral (qa_user_*), passwords were not printed`);
