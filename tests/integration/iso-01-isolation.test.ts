/** TC-INT-ISO-01: isolation matrix (docs/test-design/integration-suite.md). */
import { tokenOf } from '../helpers/auth';
import { taskTitle } from '../helpers/factories';
import { newProject, newTask } from '../helpers/fixtures';
import { request } from '../helpers/http';
import { kanban } from '../helpers/services/kanban';
import { relations } from '../helpers/services/misc';
import { projects } from '../helpers/services/projects';
import { tasks } from '../helpers/services/tasks';
import { Teardown } from '../helpers/teardown';
import { stepOf, title, trace } from '../helpers/trace';

const cleanup = new Teardown();
afterAll(async () => cleanup.run());

describe('Isolation', () => {
  it(title('TC-INT-ISO-01', 'P1', 'Isolation matrix: read, list, search, update, delete, no token'), async () => {
    await trace({
      id: 'TC-INT-ISO-01', level: 'integration', priority: 'P1',
      srs: ['SRS-F-001.1', 'SRS-F-001.2', 'SRS-F-001.3', 'SRS-F-001.4', 'SRS-F-001.5', 'SRS-NF-001', 'SRS-NF-005'],
      rules: ['BR-01'], feature: 'Access isolation', story: 'matrix', behaviour: 'specified',
    });
    const a = await tokenOf('A');
    const b = await tokenOf('B');
    const secret = taskTitle('iso secret');
    const P = await newProject(cleanup, a, 'iso');
    const created = await tasks.create(a, P, secret);
    const T: number = created.data.id;
    const T2 = await newTask(a, P, 'iso second');
    await relations.create(a, T, T2, 'related');
    const view = await kanban.view(a, P);
    const refusals: Array<{ name: string; status: number; data: any }> = [];
    const refused = (name: string, res: { status: number; data: any }, status = 403) => {
      expect({ name, status: res.status }).toEqual({ name, status });
      refusals.push({ name, ...res });
    };

    await stepOf('1 Reading the project: 403 on v1 and v2', async () => {
      refused('v1 project', await projects.get(b, P));
      refused('v2 project', await projects.v2.get(b, P));
    });
    await stepOf('2 Reading the task: 403 on v1 and v2', async () => {
      refused('v1 task', await tasks.get(b, T));
      refused('v2 task', await tasks.v2.get(b, T));
    });
    await stepOf('3 Listing the tasks of the project: 403 code 7003', async () => {
      const res = await tasks.listOfProject(b, P);
      refused('task list', res);
      expect(res.data.code).toBe(7003);
    });
    await stepOf('4 Views, buckets, shares, users, teams and view tasks: 403 on each', async () => {
      const expected: Array<[string, string, number]> = [
        ['views', `/projects/${P}/views`, 1], ['buckets', `/projects/${P}/views/${view.id}/buckets`, 1], ['shares', `/projects/${P}/shares`, 1],
        ['users', `/projects/${P}/users`, 3004], ['teams', `/projects/${P}/teams`, 3004], ['view tasks', `/projects/${P}/views/${view.id}/tasks`, 7003],
      ];
      for (const [name, url, code] of expected) {
        const res = await request('v1', 'get', url, { token: b });
        refused(name, res);
        expect(res.data.code).toBe(code);
      }
    });
    await stepOf('5 Reading a related task of the owner: 403, no relation data', async () => {
      const res = await tasks.get(b, T2);
      refused('related task', res);
      expect(res.data.related_tasks).toBeUndefined();
    });
    await stepOf('6 The project list of B does not contain the project of A (v1 and v2)', async () => {
      const v1 = await projects.list(b);
      expect((v1.data as any[]).some((p) => p.id === P)).toBe(false);
      const v2 = await projects.v2.list(b, { per_page: 50 });
      expect((v2.data.items as any[]).some((p) => p.id === P)).toBe(false);
    });
    await stepOf('7 Search: B finds nothing, the control search of A finds the task', async () => {
      expect((await tasks.search(b, secret)).data).toHaveLength(0);
      expect((await tasks.search(a, secret)).data.length).toBeGreaterThanOrEqual(1);
    });
    await stepOf('8 Updating the task: 403 on v1 POST and v2 PUT', async () => {
      refused('v1 update', await tasks.update(b, T, { title: 'changed by B' }));
      refused('v2 update', await tasks.v2.put(b, T, { title: 'changed by B' }));
    });
    await stepOf('9 Deleting the task: 403', async () => {
      refused('v1 delete', await tasks.remove(b, T));
    });
    await stepOf('10 The owner re-reads: nothing changed (SRS-NF-005)', async () => {
      const task = (await tasks.get(a, T)).data;
      expect(task.title).toBe(secret);
      expect(task.done).toBe(false);
      expect(task.project_id).toBe(P);
      expect((await projects.get(a, P)).status).toBe(200);
    });
    await stepOf('11 No token, malformed token, unknown API token: 401 code 11 on three endpoints', async () => {
      const targets: Array<['v1' | 'v2', string]> = [['v1', '/projects'], ['v1', `/tasks/${T}`], ['v2', `/projects/${P}`]];
      for (const header of [undefined, 'Bearer xyz', `Bearer tk_${'0'.repeat(40)}`]) {
        for (const [version, url] of targets) {
          const res = await request(version, 'get', url, { headers: header ? { Authorization: header } : {} });
          expect({ version, url, header, status: res.status, code: res.data.code }).toEqual({ version, url, header, status: 401, code: 11 });
        }
      }
    });
    await stepOf('12 Refusal bodies disclose nothing about the refused resource (SRS-NF-001)', async () => {
      for (const r of refusals) {
        const text = JSON.stringify(r.data);
        expect({ name: r.name, leaks: text.includes(secret) || text.includes('"project_id"') || text.includes('"owner"') }).toEqual({ name: r.name, leaks: false });
        const keys = Object.keys(r.data).filter((k) => !['code', 'message', 'details', '$schema', 'title', 'status', 'detail', 'type', 'instance', 'errors', 'i18n_params'].includes(k));
        expect({ name: r.name, extra: keys }).toEqual({ name: r.name, extra: [] });
      }
    });
  });
});
