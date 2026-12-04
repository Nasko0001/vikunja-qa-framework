/** TC-INT-REL-02: invalid and cross-user relations (docs/test-design/integration-suite.md). */
import { tokenOf } from '../helpers/auth';
import { newProject, newTask } from '../helpers/fixtures';
import { relations } from '../helpers/services/misc';
import { projects } from '../helpers/services/projects';
import { tasks } from '../helpers/services/tasks';
import { Teardown } from '../helpers/teardown';
import { stepOf, title, trace } from '../helpers/trace';

const cleanup = new Teardown();
afterAll(async () => cleanup.run());

const outcome = (r: { status: number; data: any }) => [r.status, r.data?.code];
const hasRelations = async (token: string, id: number) =>
  Object.values((await tasks.get(token, id)).data.related_tasks ?? {}).some((v) => (v as unknown[]).length > 0);

describe('Invalid relations', () => {
  it(title('TC-INT-REL-02', 'P2', 'Cycle, self, duplicate and cross-user relations'), async () => {
    await trace({
      id: 'TC-INT-REL-02', level: 'integration', priority: 'P2',
      srs: ['SRS-F-007.3', 'SRS-F-007.4', 'SRS-F-007.5', 'SRS-F-007.6', 'SRS-F-001.6', 'SRS-F-008.4'],
      rules: ['BR-09', 'BR-01', 'BR-10'], feature: 'Task relations', story: 'invalid relations', behaviour: 'specified',
    });
    const a = await tokenOf('A');
    const b = await tokenOf('B');
    const P1 = await newProject(cleanup, a, 'rel invalid one');
    const P2 = await newProject(cleanup, a, 'rel invalid two');
    const X = await newTask(a, P1, 'rel x');
    const Y = await newTask(a, P1, 'rel y');
    const Z = await newTask(a, P1, 'rel z');
    const W = await newTask(a, P2, 'rel w');
    const BP = await newProject(cleanup, b, 'rel private of B');
    const TB = await newTask(b, BP, 'rel task of B');

    await stepOf('1 The same relation twice: 201 then 409 code 4008', async () => {
      expect((await relations.create(a, X, Y, 'related')).status).toBe(201);
      expect(outcome(await relations.create(a, X, Y, 'related'))).toEqual([409, 4008]);
    });
    await stepOf('2 An invalid kind: 400 code 4007', async () => {
      expect(outcome(await relations.create(a, X, Y, 'nonsense'))).toEqual([400, 4007]);
    });
    await stepOf('3 A task related to itself: 400 code 4010', async () => {
      expect(outcome(await relations.create(a, Z, Z, 'related'))).toEqual([400, 4010]);
    });
    await stepOf('4 Two-cycle of subtasks: 201 then 409 code 4023', async () => {
      const [c, d] = [await newTask(a, P1, 'cycle c'), await newTask(a, P1, 'cycle d')];
      expect((await relations.create(a, c, d, 'subtask')).status).toBe(201);
      expect(outcome(await relations.create(a, d, c, 'subtask'))).toEqual([409, 4023]);
    });
    await stepOf('5 Chain X>Y>Z allowed, closing it with Z>X: 409 code 4023', async () => {
      const [x, y, z] = [await newTask(a, P1, 'chain x'), await newTask(a, P1, 'chain y'), await newTask(a, P1, 'chain z')];
      expect((await relations.create(a, x, y, 'subtask')).status).toBe(201);
      expect((await relations.create(a, y, z, 'subtask')).status).toBe(201);
      expect(outcome(await relations.create(a, z, x, 'subtask'))).toEqual([409, 4023]);
    });
    await stepOf('6 Mutual blocking, precedes and duplicateof are accepted (no cycle check)', async () => {
      for (const kind of ['blocking', 'precedes', 'duplicateof']) {
        const [p, q] = [await newTask(a, P1, `mutual ${kind} p`), await newTask(a, P1, `mutual ${kind} q`)];
        expect((await relations.create(a, p, q, kind)).status).toBe(201);
        expect({ kind, status: (await relations.create(a, q, p, kind)).status }).toEqual({ kind, status: 201 });
      }
    });
    await stepOf('7 Own tasks of two different projects can be related (201)', async () => {
      expect((await relations.create(a, X, W, 'related')).status).toBe(201);
    });
    await stepOf('8 A relating to the private task of B: 403 and no relation appears on B\'s task', async () => {
      expect((await relations.create(a, X, TB, 'related')).status).toBe(403);
      expect(await hasRelations(b, TB)).toBe(false);
    });
    await stepOf('9 B relating its task to the task of A: 403', async () => {
      expect((await relations.create(b, TB, X, 'related')).status).toBe(403);
    });
    await stepOf('10 B creating or moving a project under the private project of A: 403 on both', async () => {
      expect((await projects.create(b, '[TEST] rel under A', P1)).status).toBe(403);
      const mine = await newProject(cleanup, b, 'rel of B to move');
      expect((await projects.update(b, mine, { title: '[TEST] rel moved', parent_project_id: P1 })).status).toBe(403);
    });
  });
});
