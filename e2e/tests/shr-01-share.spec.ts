/** TC-E2E-SHR-01: share a project, the second user sees the right rights (docs/test-design/e2e-suite.md). */
import { expect, test } from '@playwright/test';
import { tokenOf, usernameOf } from '../../tests/helpers/auth';
import { taskTitle } from '../../tests/helpers/factories';
import { newProject } from '../../tests/helpers/fixtures';
import { projects } from '../../tests/helpers/services/projects';
import { tasks } from '../../tests/helpers/services/tasks';
import { Teardown } from '../../tests/helpers/teardown';
import { ProjectPage } from '../pages/ProjectPage';
import { ShareDialog } from '../pages/ShareDialog';
import { title, trace } from '../support';

const cleanup = new Teardown();
test.afterAll(async () => cleanup.run());

test(title('TC-E2E-SHR-01', 'P2', 'Share a project; the second user sees the right rights'), async ({ browser }) => {
  await trace({ id: 'TC-E2E-SHR-01', priority: 'P2', srs: ['SRS-F-001.1', 'SRS-F-002.2', 'SRS-F-002.3', 'SRS-F-002.7'], rules: ['BR-01', 'BR-02', 'BR-03'], feature: 'Shares and permission levels', story: 'share in the interface', behaviour: 'specified' });
  const a = await tokenOf('A');
  const b = await tokenOf('B');
  const B = usernameOf('B');
  const P = await newProject(cleanup, a, 'e2e share');
  const existing = taskTitle('e2e shared task');
  await tasks.create(a, P, existing);
  const ctxA = await browser.newContext({ storageState: '.auth/A.json' });
  const ctxB = await browser.newContext({ storageState: '.auth/B.json' });
  const pageA = await ctxA.newPage();
  const pageB = await ctxB.newPage();
  try {
    await test.step('1 B opens the project before any share: access refused', async () => {
      await pageB.goto(`/projects/${P}`);
      await expect(pageB.getByRole('textbox', { name: 'Add a task…' })).toHaveCount(0);
      await expect(pageB.getByRole('link', { name: existing })).toHaveCount(0);
      expect((await projects.get(b, P)).status).toBe(403);
    });
    const dialog = new ShareDialog(pageA);
    await test.step('2 A shares the project with B in the sharing dialog', async () => {
      await dialog.open(P);
      await dialog.shareWithUser(B);
    });
    await test.step('3 A sets the level of B to Read only; B sees the project and the task but cannot add one', async () => {
      await dialog.setLevel(B, 'Read only');
      await pageB.goto(`/projects/${P}`);
      await expect(pageB.getByRole('link', { name: existing })).toBeVisible();
      await expect(pageB.getByRole('textbox', { name: 'Add a task…' })).toHaveCount(0);
      expect((await tasks.create(b, P, '[TEST] by reader')).status).toBe(403);
    });
    await test.step('4 A changes the level to Read and write; B reloads and adds a task in the interface', async () => {
      await dialog.setLevel(B, 'Read & write');
      const project = new ProjectPage(pageB);
      await project.open(P);
      const added = taskTitle('e2e added by B');
      await project.addTask(added);
      const titles = ((await tasks.listOfProject(a, P)).data as Array<{ title: string }>).map((t) => t.title);
      expect(titles).toContain(added);
    });
    await test.step('5 B cannot delete the project (403 through the API)', async () => {
      expect((await projects.remove(b, P)).status).toBe(403);
    });
  } finally {
    await ctxA.close();
    await ctxB.close();
  }
});
