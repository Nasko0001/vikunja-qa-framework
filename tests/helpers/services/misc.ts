import * as gate from '../authGate';
import { call, request, upload } from '../http';

export const RELATION_KINDS = [
  ['subtask', 'parenttask'], ['parenttask', 'subtask'], ['related', 'related'], ['duplicateof', 'duplicates'], ['duplicates', 'duplicateof'],
  ['blocking', 'blocked'], ['blocked', 'blocking'], ['precedes', 'follows'], ['follows', 'precedes'], ['copiedfrom', 'copiedto'], ['copiedto', 'copiedfrom'],
] as const;

export const relations = {
  create: (token: string, taskId: number, otherTaskId: number, kind: string) =>
    call('v1', 'put', `/tasks/${taskId}/relations`, token, { other_task_id: otherTaskId, relation_kind: kind }),
  remove: (token: string, taskId: number, kind: string, otherTaskId: number) =>
    call('v1', 'delete', `/tasks/${taskId}/relations/${kind}/${otherTaskId}`, token),
};

/** API tokens (SRS-F-018.3 to 018.7). */
export const tokens = {
  create: (token: string, body: Record<string, unknown>) => call('v1', 'put', '/tokens', token, body),
  list: (token: string) => call('v1', 'get', '/tokens', token),
  remove: (token: string, id: number) => call('v1', 'delete', `/tokens/${id}`, token),
};

export const currentUser = {
  get: (token: string) => call('v1', 'get', '/user', token),
  /** The default project is part of `GET /user` (`settings.default_project_id`); the settings route is write-only. */
  async defaultProjectId(token: string): Promise<number> {
    return (await call('v1', 'get', '/user', token)).data.settings.default_project_id;
  },
  /** Token refresh is an authentication route: it goes through the gate. */
  refresh: async () => {
    await gate.pass();
    return request('v1', 'post', '/user/token/refresh');
  },
};

/** CSV migration (SRS-F-016): detect, preview, migrate and the status of the last run. */
export const csv = {
  detect: (token: string, content: Buffer | string, name = 'data.csv') => upload('v1', 'put', '/migration/csv/detect', token, { field: 'import', name, content }),
  preview: (token: string, content: Buffer | string, config: unknown) =>
    upload('v1', 'put', '/migration/csv/preview', token, { field: 'import', name: 'data.csv', content }, config),
  migrate: (token: string, content: Buffer | string, config?: unknown) =>
    upload('v1', 'put', '/migration/csv/migrate', token, { field: 'import', name: 'data.csv', content }, config),
  status: (token: string) => call('v1', 'get', '/migration/csv/status', token),
};
