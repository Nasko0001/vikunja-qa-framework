/** TC-INT-SHR-02: team share and team administrator flag (docs/test-design/integration-suite.md). */
import { tokenOf, usernameOf } from '../helpers/auth';
import { newProject, newTask } from '../helpers/fixtures';
import { projects } from '../helpers/services/projects';
import { Level, shares, teams } from '../helpers/services/shares';
import { tasks } from '../helpers/services/tasks';
import { Teardown } from '../helpers/teardown';
import { stepOf, title, trace } from '../helpers/trace';

const cleanup = new Teardown();
afterAll(async () => cleanup.run());

describe('Team share', () => {
  it(title('TC-INT-SHR-02', 'P2', 'Team share and team administrator flag'), async () => {
    await trace({
      id: 'TC-INT-SHR-02', level: 'integration', priority: 'P2', srs: ['SRS-F-002.1', 'SRS-F-002.6', 'SRS-F-003.6'],
      rules: ['BR-02', 'BR-05'], feature: 'Shares and permission levels', story: 'team share', behaviour: 'specified',
    });
    const a = await tokenOf('A');
    const b = await tokenOf('B');
    const B = usernameOf('B');
    const P = await newProject(cleanup, a, 'team share');
    await newTask(a, P, 'team task');

    const team1 = await stepOf('1 Team1 with B as a member', async () => {
      const t = await teams.create(a, '[TEST] team1');
      expect(t.status).toBe(201);
      cleanup.team(a, t.data.id);
      expect((await teams.addMember(a, t.data.id, B)).status).toBe(201);
      return t.data.id as number;
    });
    await stepOf('2 Share the project with Team1 at level 0', async () => {
      expect((await shares.shareWithTeam(a, P, team1, Level.read)).status).toBe(201);
    });
    await stepOf('3 B reads through the team (200), cannot create a task (403)', async () => {
      expect((await projects.get(b, P)).status).toBe(200);
      expect((await tasks.create(b, P, '[TEST] by team reader')).status).toBe(403);
    });

    await stepOf('4 A member who joins after the share gains access (future member)', async () => {
      expect((await teams.removeMember(a, team1, B)).status).toBe(200);
      expect((await shares.unshareTeam(a, P, team1)).status).toBe(200);
      expect((await projects.get(b, P)).status).toBe(403);
      const t2 = await teams.create(a, '[TEST] team2');
      cleanup.team(a, t2.data.id);
      expect((await shares.shareWithTeam(a, P, t2.data.id, Level.read)).status).toBe(201);
      expect((await projects.get(b, P)).status).toBe(403); // not a member yet
      expect((await teams.addMember(a, t2.data.id, B)).status).toBe(201);
      expect((await projects.get(b, P)).status).toBe(200);
      expect((await tasks.create(b, P, '[TEST] still read only')).status).toBe(403);

      await stepOf('5 Raising the team share to level 1 lets B create a task at once', async () => {
        expect((await shares.changeTeamLevel(a, P, t2.data.id, Level.write)).status).toBe(200);
        const created = await tasks.create(b, P, '[TEST] by team writer');
        expect(created.status).toBe(201);
        await tasks.remove(a, created.data.id);
        expect((await shares.changeTeamLevel(a, P, t2.data.id, Level.read)).status).toBe(200);
      });

      await stepOf('6 Making B team administrator answers 200', async () => {
        expect((await teams.setAdmin(a, t2.data.id, B)).status).toBe(200);
      });
      await stepOf('7 The flag gives no project rights: create task and create link share stay 403', async () => {
        expect((await tasks.create(b, P, '[TEST] by team admin')).status).toBe(403);
        expect((await shares.createLink(b, P, Level.read)).status).toBe(403);
      });
    });
  });
});
