/** TC-INT-SHR-04: immediate revocation, assignment and cleanup (docs/test-design/integration-suite.md). */
import { idOf, tokenOf, usernameOf } from '../helpers/auth';
import { newProject, newTask } from '../helpers/fixtures';
import { projects } from '../helpers/services/projects';
import { Level, shares, teams } from '../helpers/services/shares';
import { tasks } from '../helpers/services/tasks';
import { Teardown } from '../helpers/teardown';
import { stepOf, title, trace } from '../helpers/trace';

const cleanup = new Teardown();
afterAll(async () => cleanup.run());

const assignees = async (token: string, taskId: number): Promise<string[]> =>
  ((await tasks.get(token, taskId)).data.assignees ?? []).map((u: { username: string }) => u.username);

describe('Revocation and cleanup', () => {
  it(title('TC-INT-SHR-04', 'P1', 'Immediate revocation and assignment cleanup'), async () => {
    await trace({
      id: 'TC-INT-SHR-04', level: 'integration', priority: 'P1',
      srs: ['SRS-F-003.4', 'SRS-F-005.1', 'SRS-F-006.1', 'SRS-F-006.2', 'SRS-F-006.3'],
      rules: ['BR-04', 'BR-07', 'BR-08'], feature: 'Cleanup after access loss', story: 'revocation', behaviour: 'specified',
    });
    const a = await tokenOf('A');
    const b = await tokenOf('B');
    const B = usernameOf('B');
    const BID = idOf('B');
    const P = await newProject(cleanup, a, 'revocation parent');
    const C = await newProject(cleanup, a, 'revocation child', P);
    const T = await newTask(a, P, 'revocation task');
    const T2 = await newTask(a, C, 'revocation child task');

    await stepOf('1 Assigning B before any share: 403 code 7003', async () => {
      const res = await tasks.assign(a, T, BID);
      expect([res.status, res.data.code]).toEqual([403, 7003]);
    });
    await stepOf('2 After a level-1 share B can be assigned in the parent and in the child (201)', async () => {
      expect((await shares.shareWithUser(a, P, B, Level.write)).status).toBe(201);
      expect((await tasks.assign(a, T, BID)).status).toBe(201);
      expect((await tasks.assign(a, T2, BID)).status).toBe(201);
      expect(await assignees(a, T)).toContain(B);
    });
    await stepOf('3 Assigning twice: 400 code 4021; unknown user: 404 code 1005', async () => {
      const twice = await tasks.assign(a, T, BID);
      expect([twice.status, twice.data.code]).toEqual([400, 4021]);
      const unknown = await tasks.assign(a, T, 99999);
      expect([unknown.status, unknown.data.code]).toEqual([404, 1005]);
    });
    await stepOf('4 Removing the share answers 200', async () => {
      expect((await shares.unshareUser(a, P, B)).status).toBe(200);
    });
    await stepOf('5 B is refused at once: project 403, task list 403 code 7003, task 403', async () => {
      expect((await projects.get(b, P)).status).toBe(403);
      const list = await tasks.listOfProject(b, P);
      expect([list.status, list.data.code]).toEqual([403, 7003]);
      expect((await tasks.get(b, T)).status).toBe(403);
    });
    await stepOf('6 The assignments of B are removed in the parent and in the descendant', async () => {
      expect(await assignees(a, T)).not.toContain(B);
      expect(await assignees(a, T2)).not.toContain(B);
    });

    await stepOf('7 Team share: removing it revokes access at once and removes the assignments', async () => {
      const P2 = await newProject(cleanup, a, 'revocation team parent');
      const C2 = await newProject(cleanup, a, 'revocation team child', P2);
      const Tp = await newTask(a, P2, 'team parent task');
      const Tc = await newTask(a, C2, 'team child task');
      const team = await teams.create(a, '[TEST] revocation team');
      cleanup.team(a, team.data.id);
      await teams.addMember(a, team.data.id, B);
      expect((await shares.shareWithTeam(a, P2, team.data.id, Level.write)).status).toBe(201);
      expect((await tasks.assign(a, Tp, BID)).status).toBe(201);
      expect((await tasks.assign(a, Tc, BID)).status).toBe(201);
      expect((await shares.unshareTeam(a, P2, team.data.id)).status).toBe(200);
      expect((await projects.get(b, P2)).status).toBe(403);
      expect(await assignees(a, Tp)).not.toContain(B);
      expect(await assignees(a, Tc)).not.toContain(B);
    });

    await stepOf('8 Cleanup only on real loss of access: with a direct and a team share, removing one keeps the assignment (recorded)', async () => {
      const P3 = await newProject(cleanup, a, 'revocation two grants');
      const T3 = await newTask(a, P3, 'two grants task');
      const team = await teams.create(a, '[TEST] revocation team 2');
      cleanup.team(a, team.data.id);
      await teams.addMember(a, team.data.id, B);
      await shares.shareWithTeam(a, P3, team.data.id, Level.write);
      await shares.shareWithUser(a, P3, B, Level.write);
      expect((await tasks.assign(a, T3, BID)).status).toBe(201);
      expect((await shares.unshareUser(a, P3, B)).status).toBe(200);
      expect((await projects.get(b, P3)).status).toBe(200);
      expect(await assignees(a, T3)).toContain(B);
    });
  });
});
