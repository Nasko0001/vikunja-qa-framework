/** TC-CTR-03: error shapes and codes, v1 versus v2 (docs/test-design/contract-suite.md). Candidate defect D-07 concerns rows 6 and 8. */
import { tokenOf } from '../helpers/auth';
import { projectTitle, taskTitle } from '../helpers/factories';
import { request } from '../helpers/http';
import { ErrorV1, ErrorV1NoCode, ErrorV2, parse } from '../helpers/schemas';
import { projects } from '../helpers/services/projects';
import { tasks } from '../helpers/services/tasks';
import { Teardown } from '../helpers/teardown';
import { stepOf, title, trace } from '../helpers/trace';

const cleanup = new Teardown();
afterAll(async () => cleanup.run());

const NO_TOKEN_MESSAGE = 'missing, malformed, expired or otherwise invalid token provided';

describe('Contract errors', () => {
  it(title('TC-CTR-03', 'P2', 'Error shapes and codes, v1 versus v2'), async () => {
    await trace({
      id: 'TC-CTR-03', level: 'contract', priority: 'P2', srs: ['SRS-F-020.4', 'SRS-F-020.5', 'SRS-F-014.2', 'SRS-F-001.5'],
      rules: ['BR-16', 'BR-01'], feature: 'API contract', story: 'error shapes',
      behaviour: 'specified',
      description: 'Rows 6 and 8 record the v2 authentication and routing errors that do not follow RFC 9457 (candidate D-07).',
    });
    const a = await tokenOf('A');
    const b = await tokenOf('B');
    const p = await projects.create(a, projectTitle('ctr errors'));
    cleanup.project(a, p.data.id);
    const P: number = p.data.id;

    await stepOf('1 Empty title: v1 400 code 4001; v2 422 validation problem on body.title', async () => {
      const v1 = await tasks.create(a, P, '');
      expect(v1.status).toBe(400);
      expect(parse(ErrorV1, v1.data, 'v1 empty title').code).toBe(4001);
      const v2 = await tasks.v2.create(a, P, { title: '' });
      expect(v2.status).toBe(422);
      expect(v2.headers['content-type']).toContain('application/problem+json');
      const problem = parse(ErrorV2, v2.data, 'v2 empty title');
      expect(problem.status).toBe(422);
      expect(problem.code).toBeUndefined();
      expect(problem.errors?.[0]).toMatchObject({ location: 'body.title', message: 'expected length >= 1' });
    });

    await stepOf('2 No title field (recorded): v1 and v2 answer 400 code 4001', async () => {
      const v1 = await tasks.create(a, P, undefined as unknown as string);
      expect(v1.status).toBe(400);
      expect(parse(ErrorV1, v1.data, 'v1 no title').code).toBe(4001);
      const v2 = await tasks.v2.create(a, P, {});
      expect(v2.status).toBe(400);
      const problem = parse(ErrorV2, v2.data, 'v2 no title');
      expect(problem).toMatchObject({ code: 4001, status: 400 });
    });

    await stepOf('3 A task that never existed: same Vikunja code 4002 on both versions', async () => {
      const v1 = await tasks.get(a, 99999999);
      const v2 = await tasks.v2.get(a, 99999999);
      expect([v1.status, v2.status]).toEqual([404, 404]);
      expect(parse(ErrorV1, v1.data, 'v1 task 404').code).toBe(4002);
      const problem = parse(ErrorV2, v2.data, 'v2 task 404');
      expect(problem).toMatchObject({ code: 4002, status: 404 });
      expect(problem.code).toBe(v1.data.code);
    });

    await stepOf('4 A project that never existed: same code 3001 on both versions', async () => {
      const v1 = await projects.get(a, 99999999);
      const v2 = await projects.v2.get(a, 99999999);
      expect([v1.status, v2.status]).toEqual([404, 404]);
      expect(parse(ErrorV1, v1.data, 'v1 project 404').code).toBe(3001);
      expect(parse(ErrorV2, v2.data, 'v2 project 404')).toMatchObject({ code: 3001, status: 404 });
    });

    await stepOf('5 A deleted task: 404 code 4040 with details on both versions', async () => {
      const created = await tasks.create(a, P, taskTitle('to trash'));
      const id: number = created.data.id;
      const removed = await tasks.remove(a, id);
      expect(removed.status).toBe(200);
      const v1 = await tasks.get(a, id);
      const v2 = await tasks.v2.get(a, id);
      expect([v1.status, v2.status]).toEqual([404, 404]);
      const e1 = parse(ErrorV1, v1.data, 'v1 trashed');
      const e2 = parse(ErrorV2, v2.data, 'v2 trashed');
      expect([e1.code, e2.code]).toEqual([4040, 4040]);
      for (const details of [e1.details, e2.details]) expect(Object.keys(details).sort()).toEqual(['can_restore', 'deleted_at', 'deleted_by', 'id', 'project_id']);
    });

    await stepOf('6 No token and malformed token: 401 code 11; v2 answers with the v1 body (D-07, recorded)', async () => {
      for (const header of [undefined, 'Bearer xyz']) {
        for (const [version, url] of [['v1', '/projects'], ['v2', '/projects']] as const) {
          const res = await request(version, 'get', url, { headers: header ? { Authorization: header } : {} });
          expect(res.status).toBe(401);
          expect(parse(ErrorV1, res.data, `${version} 401`)).toMatchObject({ code: 11, message: NO_TOKEN_MESSAGE });
          expect(res.headers['content-type']).toContain('application/json');
          expect(res.headers['content-type']).not.toContain('problem+json');
        }
      }
    });

    await stepOf('7 Another user\'s project: v1 403 code 0; v2 403 problem without code (recorded)', async () => {
      const v1 = await projects.get(b, P);
      const v2 = await projects.v2.get(b, P);
      expect([v1.status, v2.status]).toEqual([403, 403]);
      expect(parse(ErrorV1, v1.data, 'v1 403').code).toBe(0);
      const problem = parse(ErrorV2, v2.data, 'v2 403');
      expect(problem.status).toBe(403);
      expect(problem.code).toBeUndefined();
      expect(v2.headers['content-type']).toContain('application/problem+json');
    });

    await stepOf('8 Unknown v2 path: 404 {message} in application/json (D-07, recorded)', async () => {
      const res = await request('v2', 'get', '/nothing-here', { token: a });
      expect(res.status).toBe(404);
      expect(parse(ErrorV1NoCode, res.data, 'v2 unknown route').message).toBe('Not Found');
      expect(res.headers['content-type']).not.toContain('problem+json');
    });

    await stepOf('9 Create answers 201 on both versions', async () => {
      const t1 = await tasks.create(a, P, taskTitle('v1 create'));
      const t2 = await tasks.v2.create(a, P, { title: taskTitle('v2 create') });
      const p1 = await projects.create(a, projectTitle('v1 create'));
      cleanup.project(a, p1.data.id);
      const p2 = await projects.v2.create(a, projectTitle('v2 create'));
      cleanup.project(a, p2.data.id);
      expect([t1.status, t2.status, p1.status, p2.status]).toEqual([201, 201, 201, 201]);
    });

    await stepOf('10 Delete answers 200 with a message on v1 and 204 without body on v2', async () => {
      const t1 = await tasks.create(a, P, taskTitle('del v1'));
      const t2 = await tasks.create(a, P, taskTitle('del v2'));
      const d1 = await tasks.remove(a, t1.data.id);
      expect(d1.status).toBe(200);
      expect(d1.data).toEqual({ message: 'Successfully deleted.' });
      const d2 = await tasks.v2.remove(a, t2.data.id);
      expect(d2.status).toBe(204);
      expect(d2.data === '' || d2.data === undefined || d2.data === null).toBe(true);
    });
  });
});
