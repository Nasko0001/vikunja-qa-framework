/** TC-INT-KAN-01: default structure, default bucket, bucket deletion, last bucket (docs/test-design/integration-suite.md). */
import { tokenOf } from '../helpers/auth';
import { newKanbanProject, newTask } from '../helpers/fixtures';
import { kanban } from '../helpers/services/kanban';
import { projects } from '../helpers/services/projects';
import { tasks } from '../helpers/services/tasks';
import { Teardown } from '../helpers/teardown';
import { stepOf, title, trace } from '../helpers/trace';

const cleanup = new Teardown();
afterAll(async () => cleanup.run());

const byTitle = (buckets: Array<{ id: number; title: string }>, name: string) => buckets.find((b) => b.title === name)!;

describe('Kanban structure', () => {
  it(title('TC-INT-KAN-01', 'P2', 'Default structure, default bucket, bucket deletion, last bucket'), async () => {
    await trace({
      id: 'TC-INT-KAN-01', level: 'integration', priority: 'P2',
      srs: ['SRS-F-009.1', 'SRS-F-009.2', 'SRS-F-009.3', 'SRS-F-009.4', 'SRS-F-009.5', 'SRS-F-009.6'],
      rules: ['BR-11'], feature: 'Kanban buckets', story: 'structure', behaviour: 'specified',
    });
    const a = await tokenOf('A');
    const { id: P, view } = await newKanbanProject(cleanup, a, 'kan structure');

    const buckets = await stepOf('1 A new project has a Kanban view with To-Do, Doing, Done (limit 0), default To-Do, done Done', async () => {
      const res = await kanban.buckets(a, P, view.id);
      expect(res.status).toBe(200);
      const list = res.data as Array<{ id: number; title: string; limit: number }>;
      expect(list.map((b) => b.title)).toEqual(['To-Do', 'Doing', 'Done']);
      expect(list.map((b) => b.limit)).toEqual([0, 0, 0]);
      expect(view.default_bucket_id).toBe(byTitle(list, 'To-Do').id);
      expect(view.done_bucket_id).toBe(byTitle(list, 'Done').id);
      return list;
    });

    await stepOf('2 A task created without a bucket lands in the default bucket', async () => {
      const t = await newTask(a, P, 'kan default');
      expect(await kanban.bucketOf(a, P, view.id, t)).toBe(view.default_bucket_id);
    });

    await stepOf('3 The bucket list embeds no tasks; the view task listing does (SRS-F-009.6)', async () => {
      const res = await kanban.buckets(a, P, view.id);
      for (const bucket of res.data as Array<{ tasks?: unknown[] | null }>) expect(bucket.tasks ?? []).toHaveLength(0);
      const counts = await kanban.counts(a, P, view.id);
      expect(Object.values(counts).reduce((s, n) => s + n, 0)).toBeGreaterThanOrEqual(1);
    });

    await stepOf('4 Deleting a bucket that holds a task moves the task to the default bucket', async () => {
      const extra = await kanban.createBucket(a, P, view.id, 'Extra');
      expect(extra.status).toBe(201);
      const created = await tasks.create(a, P, '[TEST] kan in extra', { bucket_id: extra.data.id });
      expect(created.status).toBe(201);
      expect(await kanban.bucketOf(a, P, view.id, created.data.id)).toBe(extra.data.id);
      expect((await kanban.deleteBucket(a, P, view.id, extra.data.id)).status).toBe(200);
      expect(await kanban.bucketOf(a, P, view.id, created.data.id)).toBe(view.default_bucket_id);
    });

    await stepOf('5 The default bucket can be deleted; the view then has no default bucket (SRS-F-009.5)', async () => {
      const own = await newKanbanProject(cleanup, a, 'kan default delete');
      const ownBuckets = (await kanban.buckets(a, own.id, own.view.id)).data as Array<{ id: number; title: string }>;
      expect((await kanban.deleteBucket(a, own.id, own.view.id, byTitle(ownBuckets, 'To-Do').id)).status).toBe(200);
      const refreshed = await kanban.view(a, own.id);
      expect(refreshed.default_bucket_id).toBe(0);
    });

    await stepOf('6 Buckets can be deleted down to one; the last one is refused with 412 code 10003', async () => {
      const own = await newKanbanProject(cleanup, a, 'kan last bucket');
      const list = (await kanban.buckets(a, own.id, own.view.id)).data as Array<{ id: number; title: string }>;
      expect((await kanban.deleteBucket(a, own.id, own.view.id, list[0].id)).status).toBe(200);
      expect((await kanban.deleteBucket(a, own.id, own.view.id, list[1].id)).status).toBe(200);
      const last = await kanban.deleteBucket(a, own.id, own.view.id, list[2].id);
      expect([last.status, last.data.code]).toEqual([412, 10003]);
      expect((await projects.get(a, own.id)).status).toBe(200);
    });
    void buckets;
  });
});
