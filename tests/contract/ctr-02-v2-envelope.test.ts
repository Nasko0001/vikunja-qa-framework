/** TC-CTR-02: v2 conformance, list envelope and page cap (docs/test-design/contract-suite.md). */
import { tokenOf } from '../helpers/auth';
import { projectTitle, taskTitle } from '../helpers/factories';
import { ErrorV1NoCode, ErrorV2, PaginatedTaskV2, ProjectV2, SCHEMA_KEYS, TaskReadV2, TaskV2, parse } from '../helpers/schemas';
import { specDrift, specKeys, specV2 } from '../helpers/spec';
import { projects } from '../helpers/services/projects';
import { tasks } from '../helpers/services/tasks';
import { Teardown } from '../helpers/teardown';
import { stepOf, title, trace } from '../helpers/trace';

const cleanup = new Teardown();
afterAll(async () => cleanup.run());

const FIXTURE = 55;

describe('Contract v2', () => {
  it(title('TC-CTR-02', 'P2', 'v2 responses conform; list envelope and page cap'), async () => {
    await trace({
      id: 'TC-CTR-02', level: 'contract', priority: 'P2', srs: ['SRS-F-020.3', 'SRS-F-020.6', 'SRS-NF-007'],
      feature: 'API contract', story: 'v2 envelope and paging', behaviour: 'specified',
    });
    const a = await tokenOf('A');

    await stepOf('1 The v2 specification is served in JSON and YAML without a token', async () => {
      const json = await specV2('/api/v2/openapi.json');
      expect(json.status).toBe(200);
      expect(json.contentType).toContain('application/openapi+json');
      expect(json.body.openapi).toMatch(/^3\.1/);
      for (const name of ['Task', 'Project', 'PaginatedTask', 'VikunjaErrorModel']) expect(json.body.components.schemas[name]).toBeDefined();
      const yaml = await specV2('/api/v2/openapi.yaml');
      expect(yaml.status).toBe(200);
      expect(yaml.contentType).toContain('application/openapi+yaml');
    });

    await stepOf('2 Drift guard: schema keys equal specification properties', async () => {
      expect(specDrift(SCHEMA_KEYS.ProjectV2, specKeys('v2', 'Project'))).toEqual({ notInSchema: [], notInSpec: [] });
      expect(specDrift(SCHEMA_KEYS.TaskV2, specKeys('v2', 'Task'))).toEqual({ notInSchema: [], notInSpec: [] });
      expect(specDrift(SCHEMA_KEYS.TaskReadV2, specKeys('v2', 'TaskReadOneBody'))).toEqual({ notInSchema: [], notInSpec: [] });
      expect(specDrift(SCHEMA_KEYS.PaginatedTaskV2, specKeys('v2', 'PaginatedTask'))).toEqual({ notInSchema: [], notInSpec: [] });
      expect(specDrift(SCHEMA_KEYS.ErrorV2, specKeys('v2', 'VikunjaErrorModel'))).toEqual({ notInSchema: [], notInSpec: [] });
    });

    let projectId = 0;
    await stepOf('3 v2 project and task: create (Task) then read (TaskReadOneBody) satisfy the strict schemas', async () => {
      const p = await projects.v2.create(a, projectTitle('ctr v2'));
      expect(p.status).toBe(201);
      projectId = p.data.id;
      cleanup.project(a, projectId);
      parse(ProjectV2, p.data, 'created project');
      const read = await projects.v2.get(a, projectId);
      expect(read.status).toBe(200);
      parse(ProjectV2, read.data, 'read project');
      const t = await tasks.v2.create(a, projectId, { title: taskTitle('v2 task') });
      expect(t.status).toBe(201);
      parse(TaskV2, t.data, 'created task');
      const tr = await tasks.v2.get(a, t.data.id);
      expect(tr.status).toBe(200);
      parse(TaskReadV2, tr.data, 'read task (TaskReadOneBody)');
    });

    let big = 0;
    await stepOf(`4 Bulk create ${FIXTURE} tasks in one call (fixture F2)`, async () => {
      const project = await projects.v2.create(a, projectTitle('ctr v2 paging'));
      big = project.data.id;
      cleanup.project(a, big);
      const bulk = await tasks.v2.bulkCreate(a, big, Array.from({ length: FIXTURE }, (_, i) => `[TEST] paging ${String(i).padStart(2, '0')}`));
      expect(bulk.status).toBe(201);
      expect(bulk.data.tasks).toHaveLength(FIXTURE);
    });

    await stepOf('5 v2 list: per_page 1, 50, 51, 1000 and the cap of 50', async () => {
      const expected: Array<[number, number, number]> = [[1, 1, 55], [50, 50, 2], [51, 50, 2], [1000, 50, 2]]; // per_page, items, total_pages
      for (const [perPage, items, totalPages] of expected) {
        const res = await tasks.v2.list(a, big, { per_page: perPage });
        expect(res.status).toBe(200);
        const body = parse(PaginatedTaskV2, res.data, `list per_page=${perPage}`);
        expect(Object.keys(body).sort()).toEqual(['$schema', 'items', 'page', 'per_page', 'total', 'total_pages']);
        expect(body.items).toHaveLength(items);
        expect(body.per_page).toBe(Math.min(perPage, 50));
        expect(body.total).toBe(FIXTURE);
        expect(body.total_pages).toBe(totalPages);
      }
    });

    await stepOf('6 v2 pages 1, 2, 3 and 99: past the end is an empty array, total_pages stays 2 (recorded)', async () => {
      const expected: Array<[number, number]> = [[1, 50], [2, 5], [3, 0], [99, 0]];
      for (const [page, items] of expected) {
        const res = await tasks.v2.list(a, big, { per_page: 50, page });
        expect(res.status).toBe(200);
        expect(res.data.items).toHaveLength(items);
        expect(Array.isArray(res.data.items)).toBe(true);
        expect(res.data.page).toBe(page);
        expect(res.data.total_pages).toBe(2);
      }
    });

    await stepOf('7 v2 refuses per_page 0, -1, abc and page 0 with 422 (recorded)', async () => {
      for (const params of [{ per_page: 0 }, { per_page: -1 }, { per_page: 'abc' }, { page: 0 }]) {
        const res = await tasks.v2.list(a, big, params);
        expect(res.status).toBe(422);
        const problem = parse(ErrorV2, res.data, `422 for ${JSON.stringify(params)}`);
        expect(problem.status).toBe(422);
        expect(res.headers['content-type']).toContain('application/problem+json');
      }
    });

    await stepOf('8 v2 list of an empty project (recorded)', async () => {
      const empty = await projects.v2.create(a, projectTitle('ctr v2 empty'));
      cleanup.project(a, empty.data.id);
      const res = await tasks.v2.list(a, empty.data.id);
      expect(res.status).toBe(200);
      expect(parse(PaginatedTaskV2, res.data, 'empty list')).toMatchObject({ items: [], total: 0, total_pages: 0, page: 1, per_page: 50 });
    });

    await stepOf('9 v1 list of the same project: cap of 50 and pagination headers', async () => {
      const expected: Array<[number | string, number, string]> = [[1, 1, '55'], [50, 50, '2'], [51, 50, '2'], [1000, 50, '2'], [0, 50, '2']];
      for (const [perPage, items, totalPages] of expected) {
        const res = await tasks.listOfProject(a, big, { per_page: perPage });
        expect(res.status).toBe(200);
        expect(res.data).toHaveLength(items);
        expect(res.headers['x-pagination-total-pages']).toBe(totalPages);
        expect(res.headers['x-pagination-result-count']).toBe(String(items));
      }
    });

    await stepOf('10 v1 refuses a negative or non-numeric per_page with 400 and a body without code (recorded)', async () => {
      const negative = await tasks.listOfProject(a, big, { per_page: -1 });
      expect(negative.status).toBe(400);
      expect(parse(ErrorV1NoCode, negative.data, 'negative per_page').message).toBe('Per page amount cannot be negative.');
      const text = await tasks.listOfProject(a, big, { per_page: 'abc' });
      expect(text.status).toBe(400);
      expect(parse(ErrorV1NoCode, text.data, 'text per_page').message).toBe('Bad per page amount requested.');
    });

    await stepOf('11 v1 pages 0, 2, 3, 99: page 0 behaves as page 1; past the end the total-pages header is 0 (recorded)', async () => {
      const expected: Array<[number, number, string]> = [[0, 50, '2'], [2, 5, '2'], [3, 0, '0'], [99, 0, '0']];
      for (const [page, items, totalPages] of expected) {
        const res = await tasks.listOfProject(a, big, { per_page: 50, page });
        expect(res.status).toBe(200);
        expect(res.data).toHaveLength(items);
        expect(res.headers['x-pagination-total-pages']).toBe(totalPages);
      }
    });
  });
});
