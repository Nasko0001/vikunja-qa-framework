/** TC-E2E-KAN-01: drag and drop between buckets, done state, work-in-progress limit (docs/test-design/e2e-suite.md). */
import { expect, test } from '@playwright/test';
import { tokenOf } from '../../tests/helpers/auth';
import { taskTitle } from '../../tests/helpers/factories';
import { newKanbanProject } from '../../tests/helpers/fixtures';
import { kanban } from '../../tests/helpers/services/kanban';
import { tasks } from '../../tests/helpers/services/tasks';
import { Teardown } from '../../tests/helpers/teardown';
import { KanbanBoard } from '../pages/KanbanBoard';
import { title, trace } from '../support';

test.use({ storageState: '.auth/A.json' });
const cleanup = new Teardown();
test.afterAll(async () => cleanup.run());

test(title('TC-E2E-KAN-01', 'P2', 'Drag and drop between buckets, done state, WIP limit'), async ({ page }) => {
  await trace({ id: 'TC-E2E-KAN-01', priority: 'P2', srs: ['SRS-F-010.1', 'SRS-F-010.4', 'SRS-F-011.1'], rules: ['BR-12', 'BR-13'], feature: 'Kanban', story: 'drag and drop', behaviour: 'specified' });
  const a = await tokenOf('A');
  const { id: P, view } = await newKanbanProject(cleanup, a, 'e2e kanban');
  const names = [taskTitle('e2e card one'), taskTitle('e2e card two'), taskTitle('e2e card three')];
  const ids: number[] = [];
  for (const n of names) ids.push((await tasks.create(a, P, n)).data.id);
  const buckets = (await kanban.buckets(a, P, view.id)).data as Array<{ id: number; title: string }>;
  const doing = buckets.find((b) => b.title === 'Doing')!.id;
  expect((await kanban.setLimit(a, P, view.id, doing, 1)).status).toBe(200);
  const board = new KanbanBoard(page);

  await test.step('1 The board shows To-Do, Doing, Done and the three cards in To-Do', async () => {
    await board.open(P, view.id);
    for (const column of ['To-Do', 'Doing', 'Done']) await expect(board.columnHeading(column)).toBeVisible();
    for (const n of names) await expect(board.cardIn('To-Do', n)).toBeVisible();
  });
  await test.step('2 Drag card one to Done: the card is in Done and the task is done (API)', async () => {
    await board.drag(names[0], 'Done');
    await expect(board.cardIn('Done', names[0])).toBeVisible();
    await expect.poll(async () => (await tasks.get(a, ids[0])).data.done).toBe(true);
  });
  await test.step('3 Drag card one from Done to Doing: the task is not done any more (API)', async () => {
    await board.drag(names[0], 'Doing');
    await expect(board.cardIn('Doing', names[0])).toBeVisible();
    await expect.poll(async () => (await tasks.get(a, ids[0])).data.done).toBe(false);
  });
  await test.step('4 Drag card two to Doing (limit 1 reached): the card does not stay there', async () => {
    await expect(board.limitReached('Doing')).toBeVisible(); // the full column says so before the drop (observed)
    await board.drag(names[1], 'Doing');
    await expect(board.cardIn('Doing', names[1])).toHaveCount(0);
    await expect(board.cardIn('To-Do', names[1])).toBeVisible();
  });
  await test.step('5 API check: card two is still in To-Do, Doing holds only card one, and the API refuses the same move (412 code 10004)', async () => {
    expect(await kanban.bucketOf(a, P, view.id, ids[1])).toBe(view.default_bucket_id);
    expect((await kanban.counts(a, P, view.id))[doing]).toBe(1);
    const refusal = await kanban.moveTask(a, P, view.id, doing, ids[1]);
    expect([refusal.status, refusal.data.code]).toEqual([412, 10004]);
  });
  await test.step('6 After a reload the board matches the API state', async () => {
    await board.open(P, view.id);
    await expect(board.cardIn('Doing', names[0])).toBeVisible();
    await expect(board.cardIn('To-Do', names[1])).toBeVisible();
    await expect(board.cardIn('To-Do', names[2])).toBeVisible();
  });
});
