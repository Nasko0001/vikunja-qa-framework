import axios from 'axios';
import { UserKey, baseUrl, runtime } from './config';
import * as gate from './authGate';

const refreshed: Partial<Record<UserKey, { token: string; exp: number }>> = {};

function claims(token: string): { exp: number } {
  return JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8'));
}

/**
 * Token of a permanent user. Sessions last 600 seconds (SRS-F-018.2): when fewer than 60 seconds remain, the
 * user signs in again (one call); otherwise the token from globalSetup is reused.
 */
export async function tokenOf(user: UserKey): Promise<string> {
  const now = Date.now() / 1000;
  const cached = refreshed[user];
  if (cached && cached.exp - now > 60) return cached.token;

  const stored = runtime().users[user];
  if (!cached && stored.exp - now > 60) return stored.token;

  const username = process.env[`VIKUNJA_USER_${user}_NAME`];
  const password = process.env[`VIKUNJA_USER_${user}_PASSWORD`];
  if (!username || !password) throw new Error(`Token of user ${user} expired and VIKUNJA_USER_${user}_* is not set.`);
  await gate.pass();
  const res = await axios.post(`${baseUrl()}/api/v1/login`, { username, password }, { validateStatus: () => true });
  if (res.status !== 200) throw new Error(`Re-sign-in of user ${user} failed with HTTP ${res.status}`);
  refreshed[user] = { token: res.data.token, exp: claims(res.data.token).exp };
  return res.data.token;
}

export const usernameOf = (user: UserKey): string => runtime().users[user].username;
export const idOf = (user: UserKey): number => runtime().users[user].id;
