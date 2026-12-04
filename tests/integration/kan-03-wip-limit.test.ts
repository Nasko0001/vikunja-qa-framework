/** TC-INT-KAN-03: work-in-progress limit on move and create (docs/test-design/integration-suite.md). */
import { tokenOf } from '../helpers/auth';
import { newKanbanProject, newTask } from '../helpers/fixtures';
import { ErrorV2, parse } from '../helpers/schemas';
import { kanban } from '../helpers/services/kanban';
import { tasks } from '../helpers/services/tasks';
import { Teardown } from '../helpers/teardown';
import { stepOf, title, trace } from '../helpers/trace';

const cleanup = new Teardown();
afterAll(async () => cleanup.run());

describe('WIP limit', () => {
  it(title('TC-INT-KAN-03', 'P2', 'WIP limit on move and create'), async () => {
    await trace({
      id: 'TC-INT-KAN-03', level: 'integration', priority: 'P2', srs: ['SRS-F-011.1', 'SRS-F-011.2', 'SRS-F-011.3', 'SRS-F-011.5'],
      rules: ['BR-13'], feature: 'Work-in-progress limits', story: 'limit 2', behaviour: 'specified',
    });
    const a = await tokenOf('A');
    const { id: P, view } = await newKanbanProject(cleanup, a, 'kan wip');
    const limited = (await kanban.createBucket(a, P, view.id, 'Limited', 2)).data.id as number;
    for (const name of ['wip one', 'wip two']) expect((await tasks.create(a, P, `[TEST] ${name}`, { bucket_id: limited })).status).toBe(201);
    const T3 = await newTask(a, P, 'wip three');
    const count = async () => (await kanban.counts(a, P, view.id))[limited];
    expect(await count()).toBe(2);

    const refusal = (r: { status: number; data: any }) => [r.status, r.data.code];

    await stepOf('1 Moving a third task into the full bucket: 412 code 10004, the task stays', async () => {
      expect(refusal(await kanban.moveTask(a, P, view.id, limited, T3))).toEqual([412, 10004]);
      expect(await kanban.bucketOf(a, P, view.id, T3)).toBe(view.default_bucket_id);
    });
    await stepOf('2 Creating a task directly in the full bucket: 412 code 10004, nothing created', async () => {
      expect(refusal(await tasks.create(a, P, '[TEST] wip refused', { bucket_id: limited }))).toEqual([412, 10004]);
      expect(await count()).toBe(2);
    });
    await stepOf('3 The same two operations through API v2 answer 412 code 10004 as a problem body', async () => {
      const move = await kanban.moveTaskV2(a, P, view.id, limited, T3);
      expect(move.status).toBe(412);
      expect(parse(ErrorV2, move.data, 'v2 move')).toMatchObject({ code: 10004, status: 412 });
      const create = await tasks.v2.create(a, P, { title: '[TEST] wip v2 refused', bucket_id: limited });
      expect(create.status).toBe(412);
      expect(parse(ErrorV2, create.data, 'v2 create')).toMatchObject({ code: 10004, status: 412 });
      expect(await count()).toBe(2);
    });
    await stepOf('4 A negative limit: 412 code 2002', async () => {
      expect(refusal(await kanban.updateBucket(a, P, view.id, limited, { title: 'Limited', limit: -1 }))).toEqual([412, 2002]);
    });
    await stepOf('5 Lowering the limit below the current count is accepted and leaves the bucket over its limit (recorded)', async () => {
      expect((await kanban.setLimit(a, P, view.id, limited, 1)).status).toBe(200);
      expect(await count()).toBe(2);
    });
  });
});
