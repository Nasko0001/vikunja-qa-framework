import fs from 'fs';
import path from 'path';

/**
 * Prepares the browser sessions (design section 2): the API sessions recorded by the Jest global setup are written
 * to the local storage of the web application (key `token`), so the browser starts signed in and no sign-in form
 * is used. When the recorded tokens are missing or about to expire, the same sign-in routine as the API suites runs
 * (two sign-ins through its 429 handling).
 */
const TESTS = path.resolve(__dirname, '..', 'tests');
const AUTH = path.resolve(__dirname, '.auth');

export default async function globalSetup(): Promise<void> {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const dotenv = require(path.join(TESTS, 'node_modules', 'dotenv'));
  dotenv.config({ path: path.join(TESTS, '.env') });
  dotenv.config({ path: path.resolve(__dirname, '..', 'infra', '.env') });

  const file = path.join(TESTS, '.runtime-tokens.json');
  const stale = () => {
    if (!fs.existsSync(file)) return true;
    const t = JSON.parse(fs.readFileSync(file, 'utf8'));
    return Math.min(t.users.A.exp, t.users.B.exp) - Date.now() / 1000 < 420; // the suite needs about 7 minutes
  };
  if (stale()) {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    await require(path.join(TESTS, 'globalSetup.js'))();
  }
  const runtime = JSON.parse(fs.readFileSync(file, 'utf8'));
  fs.mkdirSync(AUTH, { recursive: true });
  for (const user of ['A', 'B'] as const) {
    const state = { cookies: [], origins: [{ origin: runtime.baseUrl, localStorage: [{ name: 'token', value: runtime.users[user].token }] }] };
    fs.writeFileSync(path.join(AUTH, `${user}.json`), JSON.stringify(state));
  }
}
