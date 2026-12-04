/**
 * Level 0 smoke suite (QAP section 3): four wide and shallow checks that must all pass before any other level runs.
 * One failure means NO-GO for the whole pipeline.
 */
import { runtime } from '../helpers/config';
import { tokenOf, usernameOf } from '../helpers/auth';
import { call } from '../helpers/http';
import { projectTitle, taskTitle } from '../helpers/factories';
import { projects } from '../helpers/services/projects';
import { tasks } from '../helpers/services/tasks';
import { kanban } from '../helpers/services/kanban';
import { Level, shares } from '../helpers/services/shares';
import { Teardown } from '../helpers/teardown';
import { title, trace } from '../helpers/trace';

const cleanup = new Teardown();
afterEach(async () => {
  await cleanup.run();
});

describe('Smoke', () => {
  it(title('TC-SMK-01', 'P1', 'Instance reachable, version v2.8.0, sign-in works'), async () => {
    await trace({
      id: 'TC-SMK-01', level: 'smoke', priority: 'P1', srs: ['SRS-F-018.1', 'SRS-NF-009'],
      feature: 'Instance', story: 'Availability and sign-in',
    });

    const info = await call('v1', 'get', '/info');
    expect(info.status).toBe(200);
    expect(info.data.version).toBe('v2.8.0');
    expect(info.data.auth.local.enabled).toBe(true);

    // The sign-in is performed once per run by globalSetup (authentication is limited to 10 calls per minute per
    // IP) and its outcome is recorded; this test asserts that recorded sign-in and then uses the session.
    const recorded = runtime().users.A;
    expect(recorded.signIn.status).toBe(200);
    expect(typeof recorded.token).toBe('string');

    const me = await call('v1', 'get', '/user', await tokenOf('A'));
    expect(me.status).toBe(200);
    expect(me.data.username).toBe(usernameOf('A'));
  });

  it(title('TC-SMK-02', 'P1', 'Project create, read, update, delete'), async () => {
    await trace({
      id: 'TC-SMK-02', level: 'smoke', priority: 'P1', srs: ['SRS-F-014.1', 'SRS-F-020.4'],
      feature: 'Projects', story: 'Project lifecycle',
    });
    const a = await tokenOf('A');
    const name = projectTitle('smoke project');

    const created = await projects.create(a, name);
    expect(created.status).toBe(201);
    const id: number = created.data.id;
    cleanup.project(a, id);
    expect(created.data.title).toBe(name);

    expect((await projects.get(a, id)).data.title).toBe(name);

    const renamed = `${name} renamed`;
    expect((await projects.update(a, id, { title: renamed })).status).toBe(200);
    expect((await projects.get(a, id)).data.title).toBe(renamed);

    const listed = await projects.list(a);
    expect(listed.status).toBe(200);
    expect((listed.data as Array<{ id: number }>).some((p) => p.id === id)).toBe(true);

    const removed = await projects.remove(a, id);
    expect(removed.status).toBe(200);
    expect((await projects.get(a, id)).status).toBe(404);
  });

  it(title('TC-SMK-03', 'P1', 'Task lifecycle: create, update, done moves to the done bucket, delete'), async () => {
    await trace({
      id: 'TC-SMK-03', level: 'smoke', priority: 'P1', srs: ['SRS-F-010.2', 'SRS-F-014.1'],
      feature: 'Tasks', story: 'Task lifecycle',
    });
    const a = await tokenOf('A');
    const project = await projects.create(a, projectTitle('smoke tasks'));
    const projectId: number = project.data.id;
    cleanup.project(a, projectId);

    const name = taskTitle('smoke task');
    const created = await tasks.create(a, projectId, name);
    expect(created.status).toBe(201);
    const taskId: number = created.data.id;

    const view = await kanban.view(a, projectId);
    expect(await kanban.bucketOf(a, projectId, view.id, taskId)).toBe(view.default_bucket_id);

    // v1 update replaces the whole task: send the complete body (SRS-F-020.1).
    const updated = await tasks.update(a, taskId, { title: `${name} done`, done: true });
    expect(updated.status).toBe(200);

    const read = await tasks.get(a, taskId);
    expect(read.data.done).toBe(true);
    expect(await kanban.bucketOf(a, projectId, view.id, taskId)).toBe(view.done_bucket_id);

    expect((await tasks.remove(a, taskId)).status).toBe(200);
    const gone = await tasks.get(a, taskId);
    expect(gone.status).toBe(404);
    expect(gone.data.code).toBe(4040);
  });

  it(title('TC-SMK-04', 'P1', 'Share a project and read it as another user'), async () => {
    await trace({
      id: 'TC-SMK-04', level: 'smoke', priority: 'P1', srs: ['SRS-F-002.1', 'SRS-F-002.2'],
      feature: 'Sharing', story: 'User share at read level',
    });
    const a = await tokenOf('A');
    const b = await tokenOf('B');
    const project = await projects.create(a, projectTitle('smoke share'));
    const projectId: number = project.data.id;
    cleanup.project(a, projectId);
    await tasks.create(a, projectId, taskTitle('shared task'));

    expect((await projects.get(b, projectId)).status).toBe(403);

    const shared = await shares.shareWithUser(a, projectId, usernameOf('B'), Level.read);
    expect(shared.status).toBe(201);
    expect(shared.data.permission).toBe(Level.read);

    expect((await projects.get(b, projectId)).status).toBe(200);
    const list = await tasks.listOfProject(b, projectId);
    expect(list.status).toBe(200);
    expect((list.data as unknown[]).length).toBe(1);

    const forbidden = await tasks.create(b, projectId, taskTitle('by reader'));
    expect(forbidden.status).toBe(403);
  });
});
