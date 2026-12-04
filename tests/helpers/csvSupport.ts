import { csv } from './services/misc';
import { projects } from './services/projects';
import { waitFor } from './waitFor';

/** Title of the project every CSV import creates (SRS-F-016.5). */
export const newProjectTitleOf = (): string => 'Imported from CSV';

/** Import configuration from a detect answer, with overrides (mapping, date format...). */
export function configFrom(detected: any, over: Record<string, unknown> = {}): Record<string, unknown> {
  return { delimiter: detected.delimiter, quote_char: detected.quote_char, date_format: detected.date_format, mapping: detected.suggested_mapping, ...over };
}

interface RunStatus { id?: number; started_at?: string; finished_at?: string; error_message?: string }

/** Waits until a run different from `before` has finished or reported an error (never a fixed sleep). */
async function waitNewRun(token: string, before: RunStatus, timeoutMs = 60_000): Promise<{ finished: boolean; status: RunStatus }> {
  const status = await waitFor<RunStatus>(
    'a new CSV import run to finish',
    async () => {
      const st = ((await csv.status(token)).data ?? {}) as RunStatus;
      const isNew = st.id !== before.id || st.started_at !== before.started_at;
      return isNew && (st.error_message || (st.finished_at ?? '').startsWith('20')) ? st : false;
    },
    { timeoutMs, intervalMs: 500 },
  );
  return { finished: !status.error_message, status };
}

/**
 * One complete import: migrate, wait for the NEW run to finish, and find the project it created (the difference of
 * the "Imported from CSV" projects before and after, because every import creates its own project).
 */
export async function runImport(token: string, content: string, config: unknown) {
  const idsBefore = new Set(((await projects.list(token)).data as Array<{ id: number; title: string }>).filter((p) => p.title === newProjectTitleOf()).map((p) => p.id));
  const before = ((await csv.status(token)).data ?? {}) as RunStatus;
  const res = await csv.migrate(token, content, config);
  const done = res.status === 200 ? await waitNewRun(token, before) : { finished: false, status: before };
  const after = ((await projects.list(token)).data as Array<{ id: number; title: string }>).filter((p) => p.title === newProjectTitleOf());
  const project = after.find((p) => !idsBefore.has(p.id)) as { id: number; title: string };
  return { migrateStatus: res.status, migrateMessage: String(res.data?.message ?? ''), finished: done.finished, project, status: done.status };
}
runImport.waitNewRun = waitNewRun;
