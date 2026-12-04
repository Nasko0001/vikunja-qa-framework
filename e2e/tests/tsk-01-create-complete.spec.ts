/** TC-E2E-TSK-01: create and complete a task in the web application (docs/test-design/e2e-suite.md). */
import { expect, test } from '@playwright/test';
import { tokenOf } from '../../tests/helpers/auth';
import { taskTitle } from '../../tests/helpers/factories';
import { newKanbanProject } from '../../tests/helpers/fixtures';
import { kanban } from '../../tests/helpers/services/kanban';
import { tasks } from '../../tests/helpers/services/tasks';
import { Teardown } from '../../tests/helpers/teardown';
import { KanbanBoard } from '../pages/KanbanBoard';
import { ProjectPage } from '../pages/ProjectPage';
import { TaskPage } from '../pages/TaskPage';
import { title, trace } from '../support';

test.use({ storageState: '.auth/A.json' });
const cleanup = new Teardown();
test.afterAll(async () => cleanup.run());

test(title('TC-E2E-TSK-01', 'P2', 'Create and complete a task in the web application'), async ({ page }) => {
  await trace({ id: 'TC-E2E-TSK-01', priority: 'P2', srs: ['SRS-F-010.2', 'SRS-F-009.2'], rules: ['BR-12', 'BR-11'], feature: 'Done-state consistency', story: 'create and complete', behaviour: 'specified' });
  const a = await tokenOf('A');
  const { id: P, view } = await newKanbanProject(cleanup, a, 'e2e task');
  const name = taskTitle('e2e created');
  const project = new ProjectPage(page);

  await test.step('1 Open the project in the list view: no task yet', async () => {
    await project.open(P);
    await expect(page.getByRole('link', { name: /\[TEST\] e2e created/ })).toHaveCount(0);
  });
  await test.step('2 Add a task through the interface: it appears in the list', async () => {
    await project.addTask(name);
  });
  const taskId = await test.step('3 API check: one task, not done, in the default bucket', async () => {
    const list = (await tasks.listOfProject(a, P)).data as Array<{ id: number; title: string; done: boolean }>;
    expect(list.map((t) => t.title)).toEqual([name]);
    expect(list[0].done).toBe(false);
    expect(await kanban.bucketOf(a, P, view.id, list[0].id)).toBe(view.default_bucket_id);
    return list[0].id;
  });
  await test.step('4 Open the task and mark it done: the interface shows the done state', async () => {
    const taskPage = new TaskPage(page);
    await taskPage.open(taskId);
    await taskPage.markDone();
    await expect(taskPage.doneBadge).toBeVisible();
  });
  await test.step('5 API check: done is true and the task is in the Done bucket', async () => {
    await expect.poll(async () => (await tasks.get(a, taskId)).data.done).toBe(true);
    expect(await kanban.bucketOf(a, P, view.id, taskId)).toBe(view.done_bucket_id);
  });
  await test.step('6 The Kanban view shows the card in the Done column', async () => {
    const board = new KanbanBoard(page);
    await board.open(P, view.id);
    await expect(board.cardIn('Done', name)).toBeVisible();
  });
});
