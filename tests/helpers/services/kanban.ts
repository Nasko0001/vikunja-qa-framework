import { call } from '../http';

export interface KanbanView {
  id: number;
  default_bucket_id: number;
  done_bucket_id: number;
  [key: string]: unknown;
}

/**
 * Kanban helpers. Bucket contents come from the view task listing, never from the bucket list, which does not
 * embed tasks (SRS-F-009.6).
 */
export const kanban = {
  async view(token: string, projectId: number): Promise<KanbanView> {
    const res = await call('v1', 'get', `/projects/${projectId}/views`, token);
    const view = (res.data as Array<{ view_kind: string }>).find((v) => v.view_kind === 'kanban');
    if (!view) throw new Error(`Project ${projectId} has no Kanban view`);
    return view as unknown as KanbanView;
  },

  buckets: (token: string, projectId: number, viewId: number) => call('v1', 'get', `/projects/${projectId}/views/${viewId}/buckets`, token),
  createBucket: (token: string, projectId: number, viewId: number, title: string, limit = 0) =>
    call('v1', 'put', `/projects/${projectId}/views/${viewId}/buckets`, token, { title, limit }),
  /** v1 bucket update replaces the bucket: title and limit are both sent. */
  updateBucket: (token: string, projectId: number, viewId: number, bucketId: number, body: { title: string; limit: number }) =>
    call('v1', 'post', `/projects/${projectId}/views/${viewId}/buckets/${bucketId}`, token, body),
  /**
   * Sets the limit of a bucket and keeps its position: the v1 bucket update REPLACES the bucket (SRS-F-020.1), so a
   * body without `position` resets it to 0 and reorders the board.
   */
  async setLimit(token: string, projectId: number, viewId: number, bucketId: number, limit: number) {
    const list = (await kanban.buckets(token, projectId, viewId)).data as Array<{ id: number; title: string; position: number }>;
    const bucket = list.find((b) => b.id === bucketId);
    if (!bucket) throw new Error(`bucket ${bucketId} not found in view ${viewId}`);
    return call('v1', 'post', `/projects/${projectId}/views/${viewId}/buckets/${bucketId}`, token, { title: bucket.title, limit, position: bucket.position });
  },
  deleteBucket: (token: string, projectId: number, viewId: number, bucketId: number) =>
    call('v1', 'delete', `/projects/${projectId}/views/${viewId}/buckets/${bucketId}`, token),
  moveTask: (token: string, projectId: number, viewId: number, bucketId: number, taskId: number) =>
    call('v1', 'post', `/projects/${projectId}/views/${viewId}/buckets/${bucketId}/tasks`, token, { task_id: taskId, bucket_id: bucketId, project_view_id: viewId }),
  moveTaskV2: (token: string, projectId: number, viewId: number, bucketId: number, taskId: number) =>
    call('v2', 'put', `/projects/${projectId}/views/${viewId}/buckets/${bucketId}/tasks`, token, { task_id: taskId, project_view_id: viewId }),

  bucketsWithTasks: (token: string, projectId: number, viewId: number) =>
    call('v1', 'get', `/projects/${projectId}/views/${viewId}/tasks`, token, undefined, { per_page: 50 }),

  /** Id of the bucket that currently holds the task, or null when it is in none. */
  async bucketOf(token: string, projectId: number, viewId: number, taskId: number): Promise<number | null> {
    const res = await kanban.bucketsWithTasks(token, projectId, viewId);
    for (const bucket of res.data as Array<{ id: number; tasks: Array<{ id: number }> | null }>) {
      if ((bucket.tasks ?? []).some((t) => t.id === taskId)) return bucket.id;
    }
    return null;
  },

  /** Number of tasks in each bucket (from the view listing). */
  async counts(token: string, projectId: number, viewId: number): Promise<Record<number, number>> {
    const res = await kanban.bucketsWithTasks(token, projectId, viewId);
    const out: Record<number, number> = {};
    for (const bucket of res.data as Array<{ id: number; tasks: unknown[] | null }>) out[bucket.id] = (bucket.tasks ?? []).length;
    return out;
  },
};
