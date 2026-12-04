import fs from 'fs';
import path from 'path';

/**
 * Authentication gate (QAP section 4, README 1.5). Sign-in and registration are limited to 10 calls per minute
 * per IP address; the framework stays at 8. The calls are recorded in a file so that the count is shared by every
 * test file (the integration project runs in one worker, so the file is the single source of truth).
 */
const FILE = path.resolve(__dirname, '..', '.auth-calls.json');
export const BUDGET = 8;
export const WINDOW_MS = 60_000;

const HISTORY_MS = 10 * 60_000;

/** Every recorded call of the last ten minutes (the quiet-time check needs more than the one-minute window). */
function history(): number[] {
  try {
    return (JSON.parse(fs.readFileSync(FILE, 'utf8')) as number[]).filter((t) => Date.now() - t < HISTORY_MS);
  } catch {
    return [];
  }
}
/** The calls inside the sliding one-minute window. */
const read = (): number[] => history().filter((t) => Date.now() - t < WINDOW_MS);
const write = (calls: number[]): void => fs.writeFileSync(FILE, JSON.stringify(calls));

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

/** Records one authentication call that happened outside the gate (for example in globalSetup). */
export function record(at = Date.now()): void {
  write([...history(), at]);
}

/** Waits until a slot is free in the sliding window, then takes it. Returns the waited milliseconds. */
export async function pass(): Promise<number> {
  let waited = 0;
  for (;;) {
    const calls = read();
    if (calls.length < BUDGET) {
      write([...history(), Date.now()]);
      return waited;
    }
    const wait = Math.max(200, calls[0] + WINDOW_MS - Date.now() + 100);
    await sleep(wait);
    waited += wait;
  }
}

/** Milliseconds since the last recorded authentication call (Infinity when none in the window). */
export function sinceLastCall(): number {
  const calls = history();
  return calls.length ? Date.now() - calls[calls.length - 1] : Infinity;
}

/** Waits until no authentication call has been made for `quietMs` (used before the rate-limit test). */
export async function waitQuiet(quietMs = 65_000): Promise<number> {
  const wait = Math.max(0, quietMs - sinceLastCall());
  if (wait > 0) await sleep(wait);
  return wait;
}

/** Spacing for the lock test: one call every 7.5 s stays under the per-IP limit of 10 per minute. */
export const PACE_MS = 7_500;
