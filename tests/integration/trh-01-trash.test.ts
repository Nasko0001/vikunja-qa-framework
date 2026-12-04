/** TC-INT-TRH-01: delete, trash, restore, permanent delete, owner's Inbox (docs/test-design/integration-suite.md). */
import { tokenOf } from '../helpers/auth';
import { newProject, newTask } from '../helpers/fixtures';
import { currentUser } from '../helpers/services/misc';
import { projects } from '../helpers/services/projects';
import { tasks } from '../helpers/services/tasks';
import { Teardown } from '../helpers/teardown';
import { stepOf, title, trace } from '../helpers/trace';
import { DisposableUser, registerDisposable } from '../helpers/users';

const cleanup = new Teardown();
afterAll(async () => cleanup.run());

const items = (data: any): Array<{ id: number }> => (Array.isArray(data) ? data : data?.items ?? []);

describe('Trash and recovery', () => {
  it(title('TC-INT-TRH-01', 'P1', 'Delete, trash, restore, permanent delete (task and project tree), Inbox of a disposable user'), async () => {
    await trace({
      id: 'TC-INT-TRH-01', level: 'integration', priority: 'P1',
      srs: ['SRS-F-014.1', 'SRS-F-014.2', 'SRS-F-014.3', 'SRS-F-014.4', 'SRS-F-014.5', 'SRS-F-014.7'],
      rules: ['BR-16'], feature: 'Trash and recovery', story: 'trash cycle', behaviour: 'specified',
    });
    const a = await tokenOf('A');
    const P0 = await newProject(cleanup, a, 'trash tasks');

    const [T1, T2] = [await newTask(a, P0, 'trash one'), await newTask(a, P0, 'trash two')];
    await stepOf('1 Delete: v1 answers 200 with a message, v2 answers 204', async () => {
      const v1 = await tasks.remove(a, T1);
      expect(v1.status).toBe(200);
      expect(v1.data.message).toBeDefined();
      expect((await tasks.v2.remove(a, T2)).status).toBe(204);
    });
    await stepOf('2 A trashed task answers 404 code 4040 on both versions', async () => {
      const v1 = await tasks.get(a, T1);
      const v2 = await tasks.v2.get(a, T2);
      expect([v1.status, v1.data.code]).toEqual([404, 4040]);
      expect([v2.status, v2.data.code]).toEqual([404, 4040]);
    });
    await stepOf('3 The v2 trash lists both tasks', async () => {
      const ids = items((await tasks.v2.deleted(a)).data).map((t) => t.id);
      expect(ids).toEqual(expect.arrayContaining([T1, T2]));
    });
    await stepOf('4 Restoring through v2 makes the task readable again', async () => {
      expect((await tasks.v2.restore(a, T1)).status).toBe(200);
      const read = await tasks.get(a, T1);
      expect([read.status, read.data.project_id]).toEqual([200, P0]);
    });
    await stepOf('5 After a permanent delete the item cannot be restored: 404 code 4002', async () => {
      expect((await tasks.v2.removePermanently(a, T2)).status).toBe(204);
      const restore = await tasks.v2.restore(a, T2);
      expect([restore.status, restore.data.code]).toEqual([404, 4002]);
    });

    for (const version of ['v1', 'v2'] as const) {
      await stepOf(`6 Deleting a project tree through ${version} hides its descendants (404 code 3018) and lists only the parent in the trash`, async () => {
        const P = await newProject(cleanup, a, `trash tree ${version}`);
        const C = await newProject(cleanup, a, `trash child ${version}`, P);
        const Tp = await newTask(a, P, 'tree parent task');
        const Tc = await newTask(a, C, 'tree child task');
        const removed = version === 'v1' ? await projects.remove(a, P) : await projects.v2.remove(a, P);
        expect(removed.status).toBe(version === 'v1' ? 200 : 204);
        const child = await projects.get(a, C);
        expect([child.status, child.data.code]).toEqual([404, 3018]);
        const childTask = await tasks.get(a, Tc);
        expect([childTask.status, childTask.data.code]).toEqual([404, 3018]);
        const trash = items((await projects.v2.deleted(a)).data).map((p) => p.id);
        expect(trash).toContain(P);
        expect(trash).not.toContain(C);

        await stepOf(`7 Restoring the parent (${version} tree) brings back the child and all tasks`, async () => {
          expect((await projects.v2.restore(a, P)).status).toBe(200);
          expect((await projects.get(a, P)).status).toBe(200);
          expect((await projects.get(a, C)).status).toBe(200);
          expect((await tasks.get(a, Tp)).status).toBe(200);
          expect((await tasks.get(a, Tc)).status).toBe(200);
        });
      });
    }

    await stepOf('8 The default Inbox of a disposable user cannot be archived (412 code 3013) but can be deleted; the default project is cleared', async () => {
      const user: DisposableUser = await registerDisposable('trash');
      const inbox = ((await projects.list(user.token)).data as Array<{ id: number; title: string }>).find((p) => p.title === 'Inbox');
      expect(inbox).toBeDefined();
      const archive = await projects.update(user.token, inbox!.id, { title: 'Inbox', is_archived: true });
      expect([archive.status, archive.data.code]).toEqual([412, 3013]);
      expect(await currentUser.defaultProjectId(user.token)).toBe(inbox!.id);
      expect((await projects.remove(user.token, inbox!.id)).status).toBe(200);
      expect(await currentUser.defaultProjectId(user.token)).toBe(0);
    });
  });
});
