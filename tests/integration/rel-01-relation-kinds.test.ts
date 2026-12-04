/** TC-INT-REL-01: opposite relation for the eleven kinds (docs/test-design/integration-suite.md). */
import { tokenOf } from '../helpers/auth';
import { newProject, newTask } from '../helpers/fixtures';
import { RELATION_KINDS, relations } from '../helpers/services/misc';
import { tasks } from '../helpers/services/tasks';
import { Teardown } from '../helpers/teardown';
import { stepOf, title, trace } from '../helpers/trace';

const cleanup = new Teardown();
afterAll(async () => cleanup.run());

/** Ids of the tasks related to a task by one kind (the task read lists them under `related_tasks[kind]`). */
const related = async (token: string, taskId: number, kind: string): Promise<number[]> =>
  (((await tasks.get(token, taskId)).data.related_tasks ?? {})[kind] ?? []).map((t: { id: number }) => t.id);
const anyRelation = async (token: string, taskId: number): Promise<string[]> =>
  Object.entries((await tasks.get(token, taskId)).data.related_tasks ?? {}).filter(([, v]) => (v as unknown[]).length > 0).map(([k]) => k);

describe('Relation kinds', () => {
  it(title('TC-INT-REL-01', 'P2', 'Opposite relation for the eleven kinds'), async () => {
    await trace({
      id: 'TC-INT-REL-01', level: 'integration', priority: 'P2', srs: ['SRS-F-007.1', 'SRS-F-007.2'],
      rules: ['BR-09'], feature: 'Task relations', story: 'eleven kinds', behaviour: 'specified',
    });
    const a = await tokenOf('A');
    const P = await newProject(cleanup, a, 'relations');

    expect(RELATION_KINDS).toHaveLength(11);
    for (const [kind, opposite] of RELATION_KINDS) {
      await stepOf(`${kind} creates ${opposite} on the other task, both sides are removed together`, async () => {
        const X = await newTask(a, P, `rel ${kind} x`);
        const Y = await newTask(a, P, `rel ${kind} y`);
        expect((await relations.create(a, X, Y, kind)).status).toBe(201);
        expect(await related(a, X, kind)).toEqual([Y]);
        expect(await related(a, Y, opposite)).toEqual([X]);

        expect((await relations.remove(a, X, kind, Y)).status).toBe(200);
        expect(await anyRelation(a, X)).toEqual([]);
        expect(await anyRelation(a, Y)).toEqual([]);

        expect((await relations.create(a, X, Y, kind)).status).toBe(201);
        expect((await tasks.remove(a, Y)).status).toBe(200);
        expect(await anyRelation(a, X)).toEqual([]);
      });
    }
  });
});
