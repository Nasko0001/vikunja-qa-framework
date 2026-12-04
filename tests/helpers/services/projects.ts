import { call } from '../http';

/** Project operations (service object: tests never build raw requests unless the request is the subject). */
export const projects = {
  create: (token: string, title: string, parentProjectId = 0) =>
    call('v1', 'put', '/projects', token, { title, parent_project_id: parentProjectId }),
  get: (token: string, id: number) => call('v1', 'get', `/projects/${id}`, token),
  list: (token: string, params?: Record<string, unknown>) => call('v1', 'get', '/projects', token, undefined, params),
  /** v1 POST replaces the whole project: send every field you want to keep. */
  update: (token: string, id: number, body: Record<string, unknown>) => call('v1', 'post', `/projects/${id}`, token, body),
  remove: (token: string, id: number) => call('v1', 'delete', `/projects/${id}`, token),
  views: (token: string, id: number) => call('v1', 'get', `/projects/${id}/views`, token),

  v2: {
    create: (token: string, title: string, parentProjectId = 0) =>
      call('v2', 'post', '/projects', token, { title, parent_project_id: parentProjectId }),
    get: (token: string, id: number) => call('v2', 'get', `/projects/${id}`, token),
    list: (token: string, params?: Record<string, unknown>) => call('v2', 'get', '/projects', token, undefined, params),
    remove: (token: string, id: number) => call('v2', 'delete', `/projects/${id}`, token),
    restore: (token: string, id: number) => call('v2', 'post', `/projects/${id}/restore`, token),
    deleted: (token: string) => call('v2', 'get', '/projects/deleted', token),
  },
};
