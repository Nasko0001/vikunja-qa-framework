import fs from 'fs';
import path from 'path';

export type UserKey = 'A' | 'B';

interface RuntimeTokens {
  baseUrl: string;
  createdAt: number;
  users: Record<UserKey, { token: string; username: string; id: number; exp: number; iat: number; signIn: { status: number; at: string; cookies: Array<{ name: string; attributes: string[] }> } }>;
}

const TOKENS_FILE = path.resolve(__dirname, '..', '.runtime-tokens.json');

/** Tokens written by globalSetup.js. Read on demand so that every test file sees the same sign-ins. */
export function runtime(): RuntimeTokens {
  if (!fs.existsSync(TOKENS_FILE)) {
    throw new Error('.runtime-tokens.json is missing: run the tests through jest so that globalSetup signs the users in.');
  }
  return JSON.parse(fs.readFileSync(TOKENS_FILE, 'utf8')) as RuntimeTokens;
}

export const baseUrl = (): string => runtime().baseUrl;
