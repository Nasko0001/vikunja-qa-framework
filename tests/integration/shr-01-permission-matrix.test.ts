/** TC-INT-SHR-01: permission matrix by level (docs/test-design/integration-suite.md). */
import { idOf, tokenOf, usernameOf } from '../helpers/auth';
import { newProject, newTask } from '../helpers/fixtures';
import { projects } from '../helpers/services/projects';
import { Level, shares, teams } from '../helpers/services/shares';
import { tasks } from '../helpers/services/tasks';
import { Teardown } from '../helpers/teardown';
import { stepOf, title, trace } from '../helpers/trace';

const cleanup = new Teardown();
afterAll(async () => cleanup.run());

/** Operations of B on project P (task T) and on a scratch project Q, in the order of the decision table. */
type Row = { view: number; list: number; create: number; edit: number; deleteTask: number; createLink: number; deleteProject: number };
const TABLE: Record<string, Row> = {
  none: { view: 403, list: 403, create: 403, edit: 403, deleteTask: 403, createLink: 403, deleteProject: 403 },
  read: { view: 200, list: 200, create: 403, edit: 403, deleteTask: 403, createLink: 403, deleteProject: 403 },
  write: { view: 200, list: 200, create: 201, edit: 200, deleteTask: 200, createLink: 403, deleteProject: 403 },
  admin: { view: 200, list: 200, create: 201, edit: 200, deleteTask: 200, createLink: 201, deleteProject: 200 },
  owner: { view: 200, list: 200, create: 201, edit: 200, deleteTask: 200, createLink: 201, deleteProject: 200 },
};

describe('Permission matrix', () => {
  it(title('TC-INT-SHR-01', 'P1', 'Permission matrix, level by operation, owner rights, immediate level change'), async () => {
    await trace({
      id: 'TC-INT-SHR-01', level: 'integration', priority: 'P1',
      srs: ['SRS-F-002.1', 'SRS-F-002.2', 'SRS-F-002.3', 'SRS-F-002.4', 'SRS-F-002.5', 'SRS-F-002.7'],
      rules: ['BR-02', 'BR-03'], feature: 'Shares and permission levels', story: 'permission matrix', behaviour: 'specified',
    });
    const a = await tokenOf('A');
    const b = await tokenOf('B');
    const B = usernameOf('B');

    /** Runs the seven operations as `actor`. Scratch project Q carries the same level for the project deletion. */
    const run = async (actor: string, P: number, Q: number): Promise<Row> => {
      const T = await newTask(a, P, 'shr edit');
      const Tdel = await newTask(a, P, 'shr delete');
      const view = (await projects.get(actor, P)).status;
      const list = (await tasks.listOfProject(actor, P)).status;
      const create = await tasks.create(actor, P, '[TEST] shr created by actor');
      const edit = (await tasks.update(actor, T, { title: '[TEST] shr edited by actor' })).status;
      const deleteTask = (await tasks.remove(actor, Tdel)).status;
      const createLink = (await shares.createLink(actor, P, Level.read)).status;
      const deleteProject = (await projects.remove(actor, Q)).status;
      return { view, list, create: create.status, edit, deleteTask, createLink, deleteProject };
    };

    const P = await newProject(cleanup, a, 'shr matrix');
    const levels: Array<[keyof typeof TABLE, number | null]> = [['none', null], ['read', Level.read], ['write', Level.write], ['admin', Level.admin]];
    let shared = false;
    for (const [name, level] of levels) {
      await stepOf(`1 Level ${name}: the seven operations of B follow the table`, async () => {
        if (level !== null) {
          const res = shared ? await shares.changeUserLevel(a, P, B, level) : await shares.shareWithUser(a, P, B, level);
          expect(res.status).toBe(shared ? 200 : 201); // creation 201, immediate level change 200 (SRS-F-002.7)
          shared = true;
        }
        const Q = await newProject(cleanup, a, `shr scratch ${name}`);
        if (level !== null) expect((await shares.shareWithUser(a, Q, B, level)).status).toBe(201);
        expect(await run(b, P, Q)).toEqual(TABLE[name]);
      });
    }

    await stepOf('1b The owner holds every right (the same operations as A)', async () => {
      const own = await newProject(cleanup, a, 'shr owner');
      const scratch = await newProject(cleanup, a, 'shr owner scratch');
      expect(await run(a, own, scratch)).toEqual(TABLE.owner);
    });

    await stepOf('2 Share creation matrix: user, team and link share at levels 0, 1, 2 answer 201', async () => {
      const R = await newProject(cleanup, a, 'shr creation');
      const team = await teams.create(a, '[TEST] shr team');
      expect(team.status).toBe(201);
      cleanup.team(a, team.data.id);
      for (const level of [Level.read, Level.write, Level.admin]) {
        expect((await shares.shareWithUser(a, R, B, level)).status).toBe(201);
        expect((await shares.unshareUser(a, R, B)).status).toBe(200);
        expect((await shares.shareWithTeam(a, R, team.data.id, level)).status).toBe(201);
        expect((await shares.unshareTeam(a, R, team.data.id)).status).toBe(200);
        const link = await shares.createLink(a, R, level);
        expect(link.status).toBe(201);
        expect(link.data.permission).toBe(level);
        expect((await shares.deleteLink(a, R, link.data.id)).status).toBe(200);
      }
    });
    // Step 3 (instance administrators open any project) is verified from the source only (SRS-F-002.5, verification S).
    void idOf;
  });
});
