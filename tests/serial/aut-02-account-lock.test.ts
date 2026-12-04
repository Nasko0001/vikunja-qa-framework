/**
 * TC-INT-AUT-02: account lock with a disposable user (docs/test-design/integration-suite.md). Serial stage, first.
 * Failed sign-ins are paced by the authentication gate (8 per minute), so the per-IP limit never answers 429 before
 * the lock; the case lasts about 100 seconds.
 */
import { tokenOf } from '../helpers/auth';
import * as gate from '../helpers/authGate';
import { request } from '../helpers/http';
import { currentUser } from '../helpers/services/misc';
import { stepOf, title, trace } from '../helpers/trace';
import { DisposableUser, registerDisposable, signIn } from '../helpers/users';

jest.setTimeout(300_000);

describe('Account lock', () => {
  it(title('TC-INT-AUT-02', 'P1', 'Account lock with a disposable user'), async () => {
    await trace({
      id: 'TC-INT-AUT-02', level: 'integration', priority: 'P1',
      srs: ['SRS-F-018.1', 'SRS-F-019.2', 'SRS-F-019.3', 'SRS-F-019.4', 'SRS-NF-003', 'SRS-NF-002'],
      rules: ['BR-20', 'BR-21'], feature: 'Brute-force protection', story: 'account lock', behaviour: 'specified',
    });
    const user: DisposableUser = await stepOf('1 Register the disposable user L and sign in', () => registerDisposable('lock'));
    expect((await currentUser.get(user.token)).status).toBe(200);

    const failures = { count: 0 };
    const wrong = async () => {
      const res = await signIn(user.username, 'definitely-wrong-password');
      failures.count += 1;
      return res;
    };

    await stepOf('2 Wrong password and unknown user answer identically (403 code 1011): no user enumeration', async () => {
      const unknown = await signIn(`nosuchuser${Date.now()}`, 'whatever-password');
      const known = await wrong();
      expect([known.status, known.data.code]).toEqual([403, 1011]);
      expect([unknown.status, unknown.data.code]).toEqual([403, 1011]);
      expect(unknown.data.message).toBe(known.data.message);
    });
    await stepOf('3 No password, and an empty body, answer 400 code 1004 (neither names L)', async () => {
      await gate.pass();
      const noPassword = await request('v1', 'post', '/login', { data: { username: `nosuchuser${Date.now()}` } });
      expect([noPassword.status, noPassword.data.code]).toEqual([400, 1004]);
      await gate.pass();
      const empty = await request('v1', 'post', '/login', { data: {} });
      expect([empty.status, empty.data.code]).toEqual([400, 1004]);
    });
    await stepOf('4 Further wrong passwords up to 10 consecutive failures, all 403 code 1011', async () => {
      while (failures.count < 10) {
        const res = await wrong();
        expect({ attempt: failures.count, status: res.status, code: res.data.code }).toEqual({ attempt: failures.count, status: 403, code: 1011 });
      }
    });
    await stepOf('5 The correct password is now refused: 412 code 1040', async () => {
      const res = await signIn(user.username, user.password);
      expect([res.status, res.data.code]).toEqual([412, 1040]);
    });
    await stepOf('6 The session obtained before the lock is rejected (to observe: sessions revoked)', async () => {
      const res = await currentUser.get(user.token);
      expect(res.status).toBe(401);
    });
    await stepOf('7 The lock affects L only: user B can still sign in', async () => {
      const b = await signIn(process.env.VIKUNJA_USER_B_NAME as string, process.env.VIKUNJA_USER_B_PASSWORD as string);
      expect(b.status).toBe(200);
      expect((await currentUser.get(await tokenOf('A'))).status).toBe(200);
    });
    // The reset of the password that unlocks the account needs e-mail: verified from the source only (SRS-F-019.3, S part).
  });
});
