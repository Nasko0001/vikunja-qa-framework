/** TC-CTR-01: v1 projects and tasks conform to the specification (docs/test-design/contract-suite.md). */
import { tokenOf } from '../helpers/auth';
import { projectTitle, taskTitle } from '../helpers/factories';
import { SCHEMA_KEYS, ProjectV1, TaskV1, parse } from '../helpers/schemas';
import { specDrift, specKeys, specV1 } from '../helpers/spec';
import { projects } from '../helpers/services/projects';
import { labels, tasks } from '../helpers/services/tasks';
import { Teardown } from '../helpers/teardown';
import { stepOf, title, trace } from '../helpers/trace';

const cleanup = new Teardown();
afterAll(async () => cleanup.run());

const ZERO_DATE = '0001-01-01T00:00:00Z';

describe('Contract v1', () => {
  it(title('TC-CTR-01', 'P2', 'v1 projects and tasks conform to the specification'), async () => {
    await trace({
      id: 'TC-CTR-01', level: 'contract', priority: 'P2', srs: ['SRS-F-020.6', 'SRS-NF-007'],
      feature: 'API contract', story: 'v1 conformance', behaviour: 'specified',
    });
    const a = await tokenOf('A');

    await stepOf('1 The v1 specification is served without a token', async () => {
      const spec = await specV1();
      expect(spec.status).toBe(200);
      expect(spec.contentType).toContain('application/json');
      expect(spec.body.swagger).toBe('2.0');
      expect(spec.body.definitions['models.Project']).toBeDefined();
      expect(spec.body.definitions['models.Task']).toBeDefined();
    });

    await stepOf('2 Drift guard: schema keys equal specification properties', async () => {
      expect(specDrift(SCHEMA_KEYS.ProjectV1, specKeys('v1', 'models.Project'))).toEqual({ notInSchema: [], notInSpec: [] });
      expect(specDrift(SCHEMA_KEYS.TaskV1, specKeys('v1', 'models.Task'))).toEqual({ notInSchema: [], notInSpec: [] });
    });

    const name = projectTitle('ctr v1');
    let projectId = 0;
    await stepOf('3 Project create, read and list satisfy ProjectV1', async () => {
      const created = await projects.create(a, name);
      expect(created.status).toBe(201);
      projectId = created.data.id;
      cleanup.project(a, projectId);
      parse(ProjectV1, created.data, 'created project');
      // Recorded (O-05): the create answer carries null for fields the v1 specification does not declare nullable.
      const read = await projects.get(a, projectId);
      expect(read.status).toBe(200);
      parse(ProjectV1, read.data, 'read project');
      const list = await projects.list(a);
      expect(list.status).toBe(200);
      const found = (list.data as any[]).find((p) => p.id === projectId);
      expect(found).toBeDefined();
      parse(ProjectV1, found, 'listed project');
    });

    await stepOf('4 Minimal task: create and read satisfy TaskV1, unset dates are the zero date', async () => {
      const created = await tasks.create(a, projectId, taskTitle('minimal'));
      expect(created.status).toBe(201);
      parse(TaskV1, created.data, 'created task');
      const read = await tasks.get(a, created.data.id);
      expect(read.status).toBe(200);
      const task = parse(TaskV1, read.data, 'read task');
      expect(task.due_date).toBe(ZERO_DATE);
      expect(task.done).toBe(false);
      expect([null, undefined].includes(task.labels as any) || (task.labels as any[]).length === 0).toBe(true);
    });

    await stepOf('5 Populated task: every value comes back with its declared type, list is an array of TaskV1', async () => {
      const label = await labels.create(a, taskTitle('label'));
      cleanup.label(a, label.data.id);
      const sent = {
        description: '<p>described</p>', priority: 3, percent_done: 0.5, hex_color: 'ff0000',
        due_date: '2030-01-02T10:00:00Z', start_date: '2030-01-01T10:00:00Z', end_date: '2030-01-03T10:00:00Z',
      };
      const created = await tasks.create(a, projectId, taskTitle('populated'), sent);
      expect(created.status).toBe(201);
      await tasks.addLabel(a, created.data.id, label.data.id);
      const read = await tasks.get(a, created.data.id);
      const task = parse(TaskV1, read.data, 'populated task');
      expect(task).toMatchObject(sent);
      expect((task.labels as any[]).map((l) => l.id)).toEqual([label.data.id]);

      const list = await tasks.listOfProject(a, projectId);
      expect(list.status).toBe(200);
      expect(Array.isArray(list.data)).toBe(true);
      (list.data as unknown[]).forEach((t, i) => parse(TaskV1, t, `listed task ${i}`));
      expect(Number(list.headers['x-pagination-result-count'])).toBe((list.data as unknown[]).length);
      expect(Number(list.headers['x-pagination-total-pages'])).toBeGreaterThanOrEqual(1);
    });

    await stepOf('6 An empty project lists as [] with zero pagination headers (recorded)', async () => {
      const empty = await projects.create(a, projectTitle('ctr v1 empty'));
      cleanup.project(a, empty.data.id);
      const list = await tasks.listOfProject(a, empty.data.id);
      expect(list.status).toBe(200);
      expect(list.data).toEqual([]);
      expect(list.headers['x-pagination-result-count']).toBe('0');
      expect(list.headers['x-pagination-total-pages']).toBe('0');
    });
  });
});
