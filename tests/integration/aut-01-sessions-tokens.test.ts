/** TC-INT-AUT-01: session lifetime, refresh cookie, API token scope, revocation, expiry (docs/test-design/integration-suite.md). */
import { tokenOf } from '../helpers/auth';
import { runtime } from '../helpers/config';
import { newProject } from '../helpers/fixtures';
import { currentUser, tokens } from '../helpers/services/misc';
import { projects } from '../helpers/services/projects';
import { tasks } from '../helpers/services/tasks';
import { Teardown } from '../helpers/teardown';
import { stepOf, title, trace } from '../helpers/trace';
import { waitFor } from '../helpers/waitFor';

const cleanup = new Teardown();
afterAll(async () => cleanup.run());

const inDays = (d: number) => new Date(Date.now() + d * 86_400_000).toISOString();

describe('Sessions and API tokens', () => {
  it(title('TC-INT-AUT-01', 'P2', 'Session lifetime and refresh cookie; API token scope, revocation, expiry'), async () => {
    await trace({
      id: 'TC-INT-AUT-01', level: 'integration', priority: 'P2',
      srs: ['SRS-F-018.2', 'SRS-F-018.3', 'SRS-F-018.4', 'SRS-F-018.5', 'SRS-F-018.6'],
      rules: ['BR-20'], feature: 'Authentication, sessions and API tokens', story: 'sessions and tokens', behaviour: 'specified',
    });
    const a = await tokenOf('A');
    const P = await newProject(cleanup, a, 'token scope');
    const recorded = runtime().users.A;

    await stepOf('1 The session token lives 600 seconds', async () => {
      expect(recorded.exp - recorded.iat).toBe(600);
    });
    await stepOf('2 The refresh cookie is vikunja_refresh_token, HttpOnly, SameSite, scoped to the refresh route (recorded: lifetime 3 days)', async () => {
      const cookie = recorded.signIn.cookies.find((c) => c.name === 'vikunja_refresh_token');
      expect(cookie).toBeDefined();
      expect(cookie!.attributes).toEqual(expect.arrayContaining(['HttpOnly', 'SameSite=Lax', 'Path=/api/v1/user/token/refresh', 'Max-Age=259200']));
    });
    await stepOf('3 Refreshing without the cookie: 401 code 16005', async () => {
      const res = await currentUser.refresh();
      expect([res.status, res.data.code]).toEqual([401, 16005]);
    });

    const created = await stepOf('4 A scoped token: 201, prefix tk_, 43 characters', async () => {
      const res = await tokens.create(a, { title: '[TEST] scoped', expires_at: inDays(1), permissions: { tasks: ['read_all'] } });
      expect(res.status).toBe(201);
      cleanup.apiToken(a, res.data.id);
      expect(res.data.token).toMatch(/^tk_/);
      expect(res.data.token).toHaveLength(43);
      return res.data as { id: number; token: string };
    });
    await stepOf('5 The token value is never listed again', async () => {
      const list = await tokens.list(a);
      expect(list.status).toBe(200);
      expect(JSON.stringify(list.data)).not.toContain(created.token);
    });
    await stepOf('6 Scope: tasks 200; projects and task creation 401 code 11 (not 403)', async () => {
      expect((await tasks.search(created.token, '')).status).toBe(200);
      const projectsRes = await projects.list(created.token);
      expect([projectsRes.status, projectsRes.data.code]).toEqual([401, 11]);
      const create = await tasks.create(created.token, P, '[TEST] by scoped token');
      expect([create.status, create.data.code]).toEqual([401, 11]);
    });
    await stepOf('7 A revoked token is rejected', async () => {
      const own = await tokens.create(a, { title: '[TEST] revoked', expires_at: inDays(1), permissions: { tasks: ['read_all'] } });
      expect((await tasks.search(own.data.token, '')).status).toBe(200);
      expect((await tokens.remove(a, own.data.id)).status).toBe(200);
      expect((await tasks.search(own.data.token, '')).status).toBe(401);
    });
    await stepOf('8 A token with a 4-second expiry works at first and is rejected after (polled, no fixed sleep)', async () => {
      const short = await tokens.create(a, { title: '[TEST] short', expires_at: new Date(Date.now() + 4000).toISOString(), permissions: { tasks: ['read_all'] } });
      expect(short.status).toBe(201);
      cleanup.apiToken(a, short.data.id);
      expect((await tasks.search(short.data.token, '')).status).toBe(200);
      await waitFor('the short-lived token to be rejected', async () => (await tasks.search(short.data.token, '')).status === 401, { timeoutMs: 15_000, intervalMs: 1000 });
    });
    await stepOf('9 An unknown permission group: 400 code 14002; no expiry date: 412', async () => {
      const unknown = await tokens.create(a, { title: '[TEST] bad group', expires_at: inDays(1), permissions: { nonsense: ['read_all'] } });
      expect([unknown.status, unknown.data.code]).toEqual([400, 14002]);
      const none = await tokens.create(a, { title: '[TEST] no expiry', permissions: { tasks: ['read_all'] } });
      expect(none.status).toBe(412);
    });
  });

  /**
   * SRS-F-018.7 (known issue D-06): a token with an expiry date in the past should be refused at creation; the product
   * accepts it (201). `it.failing` passes while the defect exists and turns red when it is fixed, which is the signal to
   * remove the tag. The case is TC-INT-AUT-04, reported apart from TC-INT-AUT-01 so a known issue never blocks a gate.
   */
  it.failing(title('TC-INT-AUT-04', 'P2', 'A token with an expiry date in the past is refused at creation (known issue D-06)'), async () => {
    await trace({
      id: 'TC-INT-AUT-04', level: 'integration', priority: 'P2', srs: ['SRS-F-018.7'], rules: ['BR-20'],
      feature: 'Authentication, sessions and API tokens', story: 'expired at creation', known: 'D-06', behaviour: 'specified',
    });
    const a = await tokenOf('A');
    const past = await tokens.create(a, { title: '[TEST] past expiry', expires_at: new Date(Date.now() - 86_400_000).toISOString(), permissions: { tasks: ['read_all'] } });
    if (past.status === 201) cleanup.apiToken(a, past.data.id);
    expect(past.status).toBeGreaterThanOrEqual(400);
    expect(past.status).toBeLessThan(500);
  });
});
