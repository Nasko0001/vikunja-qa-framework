import { call } from '../http';

/** Task operations. v1 updates send complete bodies because v1 POST replaces the task (SRS-F-020.1). */
export const tasks = {
  create: (token: string, projectId: number, title: string, extra: Record<string, unknown> = {}) =>
    call('v1', 'put', `/projects/${projectId}/tasks`, token, { title, ...extra }),
  get: (token: string, id: number) => call('v1', 'get', `/tasks/${id}`, token),
  listOfProject: (token: string, projectId: number, params?: Record<string, unknown>) =>
    call('v1', 'get', `/projects/${projectId}/tasks`, token, undefined, params),
  /** Task search of the caller (`s` query), across accessible projects only (SRS-F-001.3). */
  search: (token: string, text: string) => call('v1', 'get', '/tasks', token, undefined, { s: text }),
  update: (token: string, id: number, body: Record<string, unknown>) => call('v1', 'post', `/tasks/${id}`, token, body),
  /** v2 PATCH changes only the fields sent (SRS-F-020.2). */
  patch: (token: string, id: number, body: Record<string, unknown>) => call('v2', 'patch', `/tasks/${id}`, token, body),
  remove: (token: string, id: number) => call('v1', 'delete', `/tasks/${id}`, token),
  assign: (token: string, taskId: number, userId: number) => call('v1', 'put', `/tasks/${taskId}/assignees`, token, { user_id: userId }),
  addLabel: (token: string, taskId: number, labelId: number) => call('v1', 'put', `/tasks/${taskId}/labels`, token, { label_id: labelId }),

  v2: {
    create: (token: string, projectId: number, body: Record<string, unknown>) => call('v2', 'post', `/projects/${projectId}/tasks`, token, body),
    bulkCreate: (token: string, projectId: number, titles: string[]) =>
      call('v2', 'post', `/projects/${projectId}/tasks/bulk`, token, { tasks: titles.map((title) => ({ title })) }),
    get: (token: string, id: number) => call('v2', 'get', `/tasks/${id}`, token),
    list: (token: string, projectId: number, params?: Record<string, unknown>) =>
      call('v2', 'get', `/projects/${projectId}/tasks`, token, undefined, params),
    put: (token: string, id: number, body: Record<string, unknown>) => call('v2', 'put', `/tasks/${id}`, token, body),
    remove: (token: string, id: number) => call('v2', 'delete', `/tasks/${id}`, token),
    restore: (token: string, id: number) => call('v2', 'post', `/tasks/${id}/restore`, token),
    removePermanently: (token: string, id: number) => call('v2', 'delete', `/tasks/${id}/permanent`, token),
    deleted: (token: string) => call('v2', 'get', '/tasks/deleted', token),
  },
};

export const labels = {
  create: (token: string, title: string) => call('v1', 'put', '/labels', token, { title }),
  remove: (token: string, id: number) => call('v1', 'delete', `/labels/${id}`, token),
};
