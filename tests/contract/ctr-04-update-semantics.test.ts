/** TC-CTR-04: v1 update replaces, v2 PATCH is partial (docs/test-design/contract-suite.md). The only P1 contract case. */
import { tokenOf } from '../helpers/auth';
import { projectTitle, taskTitle } from '../helpers/factories';
import { projects } from '../helpers/services/projects';
import { labels, tasks } from '../helpers/services/tasks';
import { Teardown } from '../helpers/teardown';
import { stepOf, title, trace } from '../helpers/trace';

const cleanup = new Teardown();
afterAll(async () => cleanup.run());

const ZERO_DATE = '0001-01-01T00:00:00Z';
const TEMPLATE = { description: '<p>d</p>', priority: 3, percent_done: 0.5, due_date: '2030-01-02T10:00:00Z', hex_color: 'ff0000' };

describe('Contract update semantics', () => {
  it(title('TC-CTR-04', 'P1', 'v1 update replaces, v2 PATCH is partial'), async () => {
    await trace({
      id: 'TC-CTR-04', level: 'contract', priority: 'P1', srs: ['SRS-F-020.1', 'SRS-F-020.2'],
      feature: 'API contract', story: 'update semantics', behaviour: 'specified',
    });
    const a = await tokenOf('A');
    const p = await projects.create(a, projectTitle('ctr update'));
    cleanup.project(a, p.data.id);
    const P: number = p.data.id;
    const label = await labels.create(a, taskTitle('ctr label'));
    cleanup.label(a, label.data.id);

    const make = async (name: string): Promise<number> => {
      const t = await tasks.create(a, P, name, TEMPLATE);
      expect(t.status).toBe(201);
      expect((await tasks.addLabel(a, t.data.id, label.data.id)).status).toBe(201);
      return t.data.id;
    };
    const read = async (id: number) => (await tasks.get(a, id)).data;

    const t1 = await stepOf('1 Create T1 from the template and attach the label', () => make(taskTitle('v1 replace')));
    await stepOf('2 v1 POST with only the title answers 200', async () => {
      const res = await tasks.update(a, t1, { title: 'renamed by v1' });
      expect(res.status).toBe(200);
    });
    await stepOf('3 Re-read: omitted fields are reset, the label is kept (the update response omits labels, O-04)', async () => {
      const task = await read(t1);
      expect(task.title).toBe('renamed by v1');
      expect(task.description).toBe('');
      expect(task.priority).toBe(0);
      expect(task.percent_done).toBe(0);
      expect(task.due_date).toBe(ZERO_DATE);
      expect(task.hex_color).toBe('');
      expect((task.labels as Array<{ id: number }>).map((l) => l.id)).toEqual([label.data.id]);
    });

    const t2 = await stepOf('4 Create T2 from the template and attach the label', () => make(taskTitle('v2 patch')));
    await stepOf('5 v2 PATCH {priority: 5} answers 200', async () => {
      expect((await tasks.patch(a, t2, { priority: 5 })).status).toBe(200);
    });
    const before = await read(t2);
    await stepOf('6 Re-read: only the priority changed', async () => {
      expect(before.priority).toBe(5);
      expect(before.description).toBe(TEMPLATE.description);
      expect(before.percent_done).toBe(TEMPLATE.percent_done);
      expect(before.due_date).toBe(TEMPLATE.due_date);
      expect(before.hex_color).toBe(TEMPLATE.hex_color);
      expect(before.title).toMatch(/^\[TEST\] v2 patch/);
      expect((before.labels as Array<{ id: number }>).map((l) => l.id)).toEqual([label.data.id]);
    });
    await stepOf('7 PATCH {description: ""} empties the description and changes nothing else', async () => {
      expect((await tasks.patch(a, t2, { description: '' })).status).toBe(200);
      const task = await read(t2);
      expect(task.description).toBe('');
      expect(task.priority).toBe(5);
      expect(task.percent_done).toBe(TEMPLATE.percent_done);
      expect(task.due_date).toBe(TEMPLATE.due_date);
      expect((task.labels as unknown[]).length).toBe(1);
    });
    await stepOf('8 PATCH with an empty body answers 304 Not Modified and changes nothing (recorded)', async () => {
      const snapshot = await read(t2);
      const res = await tasks.patch(a, t2, {});
      expect(res.status).toBe(304);
      const after = await read(t2);
      for (const key of ['title', 'description', 'priority', 'percent_done', 'due_date', 'hex_color', 'done']) expect(after[key]).toEqual(snapshot[key]);
    });
  });
});
