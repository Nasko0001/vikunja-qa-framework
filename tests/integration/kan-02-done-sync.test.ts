/** TC-INT-KAN-02: done synchronisation in both directions (docs/test-design/integration-suite.md). */
import { tokenOf } from '../helpers/auth';
import { newKanbanProject, newTask } from '../helpers/fixtures';
import { kanban } from '../helpers/services/kanban';
import { tasks } from '../helpers/services/tasks';
import { Teardown } from '../helpers/teardown';
import { stepOf, title, trace } from '../helpers/trace';

const cleanup = new Teardown();
afterAll(async () => cleanup.run());

describe('Done synchronisation', () => {
  it(title('TC-INT-KAN-02', 'P2', 'Done synchronisation in both directions'), async () => {
    await trace({
      id: 'TC-INT-KAN-02', level: 'integration', priority: 'P2', srs: ['SRS-F-010.1', 'SRS-F-010.2', 'SRS-F-010.3', 'SRS-F-010.4'],
      rules: ['BR-12'], feature: 'Done-state consistency', story: 'both directions', behaviour: 'specified',
    });
    const a = await tokenOf('A');
    const { id: P, view } = await newKanbanProject(cleanup, a, 'kan done');
    const buckets = (await kanban.buckets(a, P, view.id)).data as Array<{ id: number; title: string }>;
    const doing = buckets.find((b) => b.title === 'Doing')!.id;
    const T = await newTask(a, P, 'kan done task');
    const name = (await tasks.get(a, T)).data.title as string;
    const done = async () => (await tasks.get(a, T)).data.done as boolean;

    await stepOf('1 Moving the task into the done bucket marks it done', async () => {
      expect((await kanban.moveTask(a, P, view.id, view.done_bucket_id, T)).status).toBe(200);
      expect(await done()).toBe(true);
    });
    await stepOf('2 Moving it out of the done bucket marks it not done', async () => {
      expect((await kanban.moveTask(a, P, view.id, doing, T)).status).toBe(200);
      expect(await done()).toBe(false);
      expect(await kanban.bucketOf(a, P, view.id, T)).toBe(doing);
    });
    await stepOf('3 Marking the task done (complete v1 body) moves it into the done bucket', async () => {
      expect((await tasks.update(a, T, { title: name, done: true })).status).toBe(200);
      expect(await kanban.bucketOf(a, P, view.id, T)).toBe(view.done_bucket_id);
    });
    await stepOf('4 Un-marking it moves it back to the default bucket', async () => {
      expect((await tasks.update(a, T, { title: name, done: false })).status).toBe(200);
      expect(await done()).toBe(false);
      expect(await kanban.bucketOf(a, P, view.id, T)).toBe(view.default_bucket_id);
    });
  });
});
