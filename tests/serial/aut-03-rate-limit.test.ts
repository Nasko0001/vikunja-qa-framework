/**
 * TC-INT-AUT-03: per-IP rate limit on sign-in and registration (docs/test-design/integration-suite.md).
 * Serial stage, LAST: it blocks every sign-in from the runner for about a minute. Sign-ins use an unknown user name,
 * so no real account is touched or locked.
 */
import * as gate from '../helpers/authGate';
import { request } from '../helpers/http';
import { stepOf, title, trace } from '../helpers/trace';
import { waitFor } from '../helpers/waitFor';

jest.setTimeout(400_000);

const attemptLogin = (n: number) => request('v1', 'post', '/login', { data: { username: `nosuchuser${Date.now()}x${n}`, password: 'whatever-password' } });
const attemptRegister = (n: number) => request('v1', 'post', '/register', { data: { username: `rl${Date.now()}x${n}`, email: 'not-an-email', password: 'a' } });

describe('Rate limit', () => {
  it(title('TC-INT-AUT-03', 'P1', 'Per-IP rate limit on sign-in (serial stage, runs last)'), async () => {
    await trace({
      id: 'TC-INT-AUT-03', level: 'integration', priority: 'P1', srs: ['SRS-F-019.1', 'SRS-NF-002'],
      rules: ['BR-21'], feature: 'Brute-force protection', story: 'per-IP limit', behaviour: 'specified',
    });

    const quiet = async (label: string) => stepOf(`${label} Wait until no authentication call was made for 65 seconds (computed from the gate)`, () => gate.waitQuiet(65_000));

    await quiet('1');
    const statuses: number[] = [];
    let limited: Awaited<ReturnType<typeof attemptLogin>> | undefined;
    await stepOf('2 Rapid sign-ins: attempts 1 to 10 answer 403, the 11th answers 429 (10 per minute)', async () => {
      for (let n = 1; n <= 15 && !limited; n++) {
        const res = await attemptLogin(n);
        gate.record();
        statuses.push(res.status);
        if (res.status === 429) limited = res;
      }
      expect(statuses.indexOf(429) + 1).toBe(11);
      expect(statuses.slice(0, 10).every((s) => s === 403)).toBe(true);
    });
    await stepOf('3 The 429 carries Retry-After (1 to 60 seconds) and the X-Ratelimit headers', async () => {
      const h = limited!.headers;
      expect(Number(h['retry-after'])).toBeGreaterThanOrEqual(1);
      expect(Number(h['retry-after'])).toBeLessThanOrEqual(60);
      expect(h['x-ratelimit-limit']).toBe('10');
      expect(h['x-ratelimit-remaining']).toBeDefined();
      expect(h['x-ratelimit-reset']).toBeDefined();
    });

    await quiet('4a');
    await stepOf('4b Registration is limited the same way: the 11th rapid registration answers 429 (to observe)', async () => {
      const codes: number[] = [];
      for (let n = 1; n <= 15; n++) {
        const res = await attemptRegister(n);
        gate.record();
        codes.push(res.status);
        if (res.status === 429) break;
      }
      expect(codes.indexOf(429) + 1).toBe(11);
    });

    await stepOf('5 Restore the environment: poll until a sign-in answers 403 again (the limit is released)', async () => {
      await waitFor('the sign-in rate limit to be released', async () => {
        const res = await attemptLogin(0);
        gate.record();
        return res.status === 403;
      }, { timeoutMs: 90_000, intervalMs: 8_000 });
    });
  });
});
