import { randomBytes } from 'crypto';
import * as gate from './authGate';
import { request } from './http';

export interface DisposableUser {
  username: string;
  password: string;
  email: string;
  id: number;
  token: string;
}


/**
 * Registers and signs in a disposable user for one suite (QAP section 5). Registered users cannot be removed
 * through the API (BRD section 8), so suites that need one say so in their design (README 1.4). Both calls go
 * through the authentication gate.
 */
export async function registerDisposable(suite: string): Promise<DisposableUser> {
  const tag = randomBytes(3).toString('hex');
  const username = `tst${suite}${tag}`.toLowerCase();
  const email = `${username}@example.test`;
  // A fresh random password per user: nothing is written in the code.
  const password = randomBytes(18).toString('base64url');

  await gate.pass();
  const reg = await request('v1', 'post', '/register', { data: { username, email, password } });
  if (![200, 201].includes(reg.status)) throw new Error(`Registration of ${username} failed with HTTP ${reg.status}: ${JSON.stringify(reg.data)}`);

  const session = await signIn(username, password);
  if (session.status !== 200) throw new Error(`Sign-in of ${username} failed with HTTP ${session.status}`);
  const me = await request('v1', 'get', '/user', { token: session.data.token });
  return { username, password, email, id: me.data.id, token: session.data.token };
}

/** A sign-in through the gate (every authentication call of the framework uses it). */
export async function signIn(username: string, password: string) {
  await gate.pass();
  return request('v1', 'post', '/login', { data: { username, password } });
}
