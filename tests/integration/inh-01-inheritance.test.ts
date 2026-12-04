/** TC-INT-INH-01: inheritance and nearest-grant rule (docs/test-design/integration-suite.md). */
import { tokenOf, usernameOf } from '../helpers/auth';
import { newProject, newTask } from '../helpers/fixtures';
import { projects } from '../helpers/services/projects';
import { Level, shares } from '../helpers/services/shares';
import { tasks } from '../helpers/services/tasks';
import { Teardown } from '../helpers/teardown';
import { stepOf, title, trace } from '../helpers/trace';

const cleanup = new Teardown();
afterAll(async () => cleanup.run());

type Grants = Partial<Record<'R' | 'C' | 'G', number>>;
/** [read, create task, create link share] statuses of B on one project: effective level read, write, admin. */
type Probe = [number, number, number];

const SCENARIOS: Array<{ name: string; grants: Grants; R: Probe; C: Probe; G: Probe }> = [
  { name: 'read on the parent reaches every descendant at read level', grants: { R: Level.read }, R: [200, 403, 403], C: [200, 403, 403], G: [200, 403, 403] },
  { name: 'read on the child gives no access upward', grants: { C: Level.read }, R: [403, 403, 403], C: [200, 403, 403], G: [200, 403, 403] },
  { name: 'write on the parent, read on the child: the nearest grant (read) wins below', grants: { R: Level.write, C: Level.read }, R: [200, 201, 403], C: [200, 403, 403], G: [200, 403, 403] },
  { name: 'read on the parent, write on the child: the nearest grant (write) wins below', grants: { R: Level.read, C: Level.write }, R: [200, 403, 403], C: [200, 201, 403], G: [200, 201, 403] },
  { name: 'admin on the parent cannot be lowered by read on the child', grants: { R: Level.admin, C: Level.read }, R: [200, 201, 201], C: [200, 201, 201], G: [200, 201, 201] },
];

describe('Inheritance', () => {
  it(title('TC-INT-INH-01', 'P1', 'Inheritance and nearest-grant rule'), async () => {
    await trace({
      id: 'TC-INT-INH-01', level: 'integration', priority: 'P1', srs: ['SRS-F-004.1', 'SRS-F-004.2', 'SRS-F-004.3', 'SRS-F-004.4'],
      rules: ['BR-06'], feature: 'Access inheritance', story: 'nearest grant', behaviour: 'specified',
    });
    const a = await tokenOf('A');
    const b = await tokenOf('B');
    const B = usernameOf('B');
    const ids = { R: await newProject(cleanup, a, 'inh root') } as Record<'R' | 'C' | 'G', number>;
    ids.C = await newProject(cleanup, a, 'inh child', ids.R);
    ids.G = await newProject(cleanup, a, 'inh grandchild', ids.C);
    const childTask = await newTask(a, ids.C, 'inh child task');

    const probe = async (project: number): Promise<Probe> => {
      const read = (await projects.get(b, project)).status;
      const create = await tasks.create(b, project, '[TEST] inh probe');
      const link = await shares.createLink(b, project, Level.read);
      return [read, create.status, link.status];
    };
    const clear = async () => {
      for (const k of ['R', 'C', 'G'] as const) await shares.unshareUser(a, ids[k], B);
    };

    for (const [i, s] of SCENARIOS.entries()) {
      await stepOf(`${i + 1} ${s.name}`, async () => {
        await clear();
        for (const [k, level] of Object.entries(s.grants) as Array<['R' | 'C' | 'G', number]>) {
          expect((await shares.shareWithUser(a, ids[k], B, level)).status).toBe(201);
        }
        expect({ project: 'R', probe: await probe(ids.R) }).toEqual({ project: 'R', probe: s.R });
        expect({ project: 'C', probe: await probe(ids.C) }).toEqual({ project: 'C', probe: s.C });
        expect({ project: 'G', probe: await probe(ids.G) }).toEqual({ project: 'G', probe: s.G });
        if (i === 0) expect((await tasks.get(b, childTask)).status).toBe(200); // a task of the child is readable
        if (i === 1) {
          const list = ((await projects.list(b)).data as Array<{ id: number }>).map((p) => p.id);
          expect(list).toEqual(expect.arrayContaining([ids.C, ids.G]));
          expect(list).not.toContain(ids.R);
        }
      });
    }
    await stepOf('6 After removing every grant B is refused everywhere', async () => {
      await clear();
      for (const k of ['R', 'C', 'G'] as const) expect((await projects.get(b, ids[k])).status).toBe(403);
    });
  });
});
