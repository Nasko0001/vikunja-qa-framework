/** TC-INT-CSV-01: asynchronous CSV import with mapping and boundaries (docs/test-design/integration-suite.md). */
import { newProjectTitleOf } from '../helpers/csvSupport';
import { csv } from '../helpers/services/misc';
import { projects } from '../helpers/services/projects';
import { tasks } from '../helpers/services/tasks';
import { Teardown } from '../helpers/teardown';
import { stepOf, title, trace } from '../helpers/trace';
import { DisposableUser, registerDisposable } from '../helpers/users';
import { configFrom, runImport } from '../helpers/csvSupport';

const cleanup = new Teardown();
afterAll(async () => cleanup.run());

const IMPORT_TITLE = newProjectTitleOf();
const tasksOf = async (token: string, projectId: number) => (await tasks.listOfProject(token, projectId, { per_page: 50 })).data as any[];

describe('CSV import', () => {
  it(title('TC-INT-CSV-01', 'P2', 'Asynchronous CSV import with mapping and boundaries'), async () => {
    await trace({
      id: 'TC-INT-CSV-01', level: 'integration', priority: 'P2',
      srs: ['SRS-F-016.1', 'SRS-F-016.2', 'SRS-F-016.3', 'SRS-F-016.4', 'SRS-F-016.5', 'SRS-F-016.6', 'SRS-F-016.7', 'SRS-F-016.8', 'SRS-F-016.9', 'SRS-F-016.10'],
      rules: ['BR-18'], feature: 'CSV import', story: 'detect, preview, migrate', behaviour: 'specified',
    });
    const user: DisposableUser = await registerDisposable('csv');
    const t = user.token;
    const created = async (p: { id: number }) => { cleanup.project(t, p.id); return p; };

    await stepOf('1 Delimiters comma, semicolon, tab and pipe are detected with a suggested mapping', async () => {
      for (const delimiter of [',', ';', '\t', '|']) {
        const content = ['Title', 'Description', 'Priority'].join(delimiter) + '\n' + ['A', 'x', '1'].join(delimiter) + '\n';
        const res = await csv.detect(t, content);
        expect({ delimiter, status: res.status, detected: res.data.delimiter }).toEqual({ delimiter, status: 200, detected: delimiter });
        expect(res.data.suggested_mapping.map((m: { column_name: string }) => m.column_name)).toEqual(['Title', 'Description', 'Priority']);
      }
    });

    await stepOf('2 Date formats are detected, an explicit format gives the same due date (recorded)', async () => {
      const samples: Array<[string, string, string]> = [['25/12/2027', '02/01/2006', 'dmy'], ['25.12.2027', '02.01.2006', 'dots'], ['12/25/2027', '01/02/2006', 'mdy']];
      for (const [value, format, tag] of samples) {
        const content = `Title,Due\n[TEST] ${tag},${value}\n`;
        const det = await csv.detect(t, content);
        expect({ tag, detected: det.data.date_format }).toEqual({ tag, detected: format });
        const run = await runImport(t, content, configFrom(det.data, { date_format: format }));
        cleanup.project(t, run.project.id);
        const [task] = await tasksOf(t, run.project.id);
        expect({ tag, due: task.due_date.slice(0, 10) }).toEqual({ tag, due: '2027-12-25' });
      }
    });

    const simple = 'Title\n[TEST] first\n[TEST] second\n[TEST] third\n';
    const detected = (await csv.detect(t, simple)).data;
    await stepOf('3 Preview returns the number of rows and the first tasks', async () => {
      const res = await csv.preview(t, simple, configFrom(detected));
      expect(res.status).toBe(200);
      expect(res.data.total_rows).toBe(3);
      expect(res.data.tasks.length).toBeGreaterThanOrEqual(1);
    });
    await stepOf('4 Migrate answers 200 "started", runs asynchronously and finishes (new run polled)', async () => {
      const run = await runImport(t, simple, configFrom(detected));
      expect(run.migrateStatus).toBe(200);
      expect(run.migrateMessage).toMatch(/started/i);
      expect(run.finished).toBe(true);
      await created(run.project);
      expect(run.project.title).toBe(IMPORT_TITLE);
      expect(await tasksOf(t, run.project.id)).toHaveLength(3);
    });
    await stepOf('5 Every import creates its own project "Imported from CSV" (a second import makes a second project)', async () => {
      const before = ((await projects.list(t)).data as Array<{ title: string }>).filter((p) => p.title === IMPORT_TITLE).length;
      const run = await runImport(t, simple, configFrom(detected));
      await created(run.project);
      const after = ((await projects.list(t)).data as Array<{ title: string }>).filter((p) => p.title === IMPORT_TITLE).length;
      expect(after).toBe(before + 1);
    });

    await stepOf('6 A second migrate while one runs: 412 code 14005 (inconclusive when the first run is already over)', async () => {
      for (const rows of [400, 1500]) {
        const big = 'Title\n' + Array.from({ length: rows }, (_, i) => `[TEST] bulk ${i}`).join('\n') + '\n';
        const det = (await csv.detect(t, big)).data;
        const before = (await csv.status(t)).data;
        const first = await csv.migrate(t, big, configFrom(det));
        const second = await csv.migrate(t, big, configFrom(det));
        expect(first.status).toBe(200);
        const settled = await runImport.waitNewRun(t, before);
        const projectsNow = ((await projects.list(t)).data as Array<{ id: number; title: string }>).filter((p) => p.title === IMPORT_TITLE);
        projectsNow.forEach((p) => cleanup.project(t, p.id));
        if (second.status === 412) {
          expect(second.data.code).toBe(14005);
          expect(settled.finished).toBe(true);
          return;
        }
        // The first run had already finished: the check is inconclusive for this size; wait for the second run too and retry bigger.
        await runImport.waitNewRun(t, settled.status);
      }
      throw new Error('inconclusive: the first import finished before the second request in both sizes (400 and 1500 rows)');
    });

    await stepOf('7 Priority words, numbers and done words are mapped (recorded boundary: 9 is clamped to 5, abc becomes 0)', async () => {
      const content = ['Title,Priority,Done', ...[
        ['p low', 'low', 'true'], ['p medium', 'medium', 'yes'], ['p high', 'high', '1'], ['p urgent', 'urgent', 'done'],
        ['p zero', '0', 'completed'], ['p three', '3', 'false'], ['p five', '5', 'no'], ['p nine', '9', 'maybe'], ['p abc', 'abc', ''],
      ].map(([a, b, c]) => `[TEST] ${a},${b},${c}`)].join('\n') + '\n';
      const det = (await csv.detect(t, content)).data;
      const run = await runImport(t, content, configFrom(det));
      await created(run.project);
      const byTitle = Object.fromEntries((await tasksOf(t, run.project.id)).map((x) => [x.title.replace('[TEST] ', ''), x]));
      expect(['p low', 'p medium', 'p high', 'p urgent'].map((k) => byTitle[k].priority)).toEqual([2, 3, 4, 5]);
      expect(['p zero', 'p three', 'p five'].map((k) => byTitle[k].priority)).toEqual([0, 3, 5]);
      expect(byTitle['p nine'].priority).toBe(5);
      expect(byTitle['p abc'].priority).toBe(0);
      expect(['p low', 'p medium', 'p high', 'p urgent', 'p zero'].map((k) => byTitle[k].done)).toEqual([true, true, true, true, true]);
      expect(['p three', 'p five', 'p nine'].map((k) => byTitle[k].done)).toEqual([false, false, false]);
    });

    await stepOf('8 Labels are split on commas, the due date and the description are kept', async () => {
      const content = 'Title,Description,Due,Labels\n[TEST] l1,desc one,2027-03-01,"home,shop"\n';
      const det = (await csv.detect(t, content)).data;
      const run = await runImport(t, content, configFrom(det));
      await created(run.project);
      const [task] = await tasksOf(t, run.project.id);
      expect((task.labels ?? []).map((l: { title: string }) => l.title).sort()).toEqual(['home', 'shop']);
      expect(task.due_date.slice(0, 10)).toBe('2027-03-01');
      expect(task.description).toBe('desc one');
    });

    await stepOf('9 Bad input: empty file 400 code 14012, no config 400, invalid config 400 code 14016', async () => {
      const empty = await csv.detect(t, '');
      expect([empty.status, empty.data.code]).toEqual([400, 14012]);
      expect((await csv.migrate(t, 'A,B\n1,2\n')).status).toBe(400);
      const invalid = await csv.migrate(t, 'A,B\n1,2\n', { mapping: 'nonsense' });
      expect([invalid.status, invalid.data.code]).toEqual([400, 14016]);
    });

    await stepOf('10 No title mapping is accepted and empty or blank titles become "Untitled Task" (recorded, D-03)', async () => {
      const content = 'A,B\nn1,2\n';
      const det = (await csv.detect(t, content)).data;
      const ignore = det.suggested_mapping.map((m: object) => ({ ...m, attribute: 'ignore' }));
      const run = await runImport(t, content, configFrom(det, { mapping: ignore }));
      await created(run.project);
      expect((await tasksOf(t, run.project.id)).map((x) => x.title)).toEqual(['Untitled Task']);

      const blanks = 'Title,Note\nrow ok,a\n,empty title\n   ,blank title\nrow last,b\n';
      const det2 = (await csv.detect(t, blanks)).data;
      const run2 = await runImport(t, blanks, configFrom(det2));
      await created(run2.project);
      expect((await tasksOf(t, run2.project.id)).map((x) => x.title).sort()).toEqual(['Untitled Task', 'Untitled Task', 'row last', 'row ok']);
    });
  });
});
