import { z } from 'zod';

/**
 * Strict Zod schemas of the resources under contract test (docs/test-design/contract-suite.md section 2).
 * They derive from the specifications served by the instance; `specDrift` (helpers/spec.ts) compares their keys with
 * the specification, so a schema cannot diverge silently. Neither specification declares `required`: apart from the
 * fields the SRS depends on (id, title, project_id, done, created, updated), every field is optional and typed.
 * `nullable()` is used where the specification allows null (v2 collections) or where the instance was observed to
 * answer null (README 1.2, kind "recorded"; contract-suite N-6).
 */
const date = z.string();
const user = z.object({ id: z.number().int(), username: z.string() }).passthrough();
const list = z.array(z.any()).nullable().optional();
const obj = z.record(z.any()).nullable().optional();

const taskFields = {
  id: z.number().int(),
  title: z.string(),
  project_id: z.number().int(),
  done: z.boolean(),
  created: date,
  updated: date,
  description: z.string().optional(),
  done_at: date.optional(),
  due_date: date.optional(),
  start_date: date.optional(),
  end_date: date.optional(),
  priority: z.number().int().optional(),
  percent_done: z.number().optional(),
  hex_color: z.string().optional(),
  identifier: z.string().optional(),
  index: z.number().int().optional(),
  position: z.number().optional(),
  bucket_id: z.number().int().optional(),
  repeat_after: z.number().int().optional(),
  repeat_mode: z.number().int().optional(),
  is_favorite: z.boolean().optional(),
  is_unread: z.boolean().optional(),
  comment_count: z.number().int().optional(),
  time_entries_count: z.number().int().optional(),
  cover_image_attachment_id: z.number().int().optional(),
  created_by: user.nullable().optional(),
  deleted_by: user.nullable().optional(),
  deleted_at: date.optional(),
  subscription: obj,
  reactions: obj,
  related_tasks: obj,
  assignees: list,
  attachments: list,
  buckets: list,
  comments: list,
  labels: list,
  positions: list,
  reminders: list,
};

const projectFields = {
  id: z.number().int(),
  title: z.string(),
  created: date,
  updated: date,
  description: z.string().optional(),
  identifier: z.string().optional(),
  hex_color: z.string().optional(),
  is_archived: z.boolean().optional(),
  is_favorite: z.boolean().optional(),
  parent_project_id: z.number().int().nullable().optional(),
  position: z.number().optional(),
  background_blur_hash: z.string().optional(),
  background_information: z.any().nullable().optional(),
  max_permission: z.number().int().nullable().optional(),
  owner: user.nullable().optional(),
  deleted_at: date.optional(),
  deleted_by: user.nullable().optional(),
  subscription: obj,
  views: list,
};

const v2 = { $schema: z.string().optional() };

/** v1 allows additional keys (the Swagger 2.0 document does not forbid them); unknown keys are reported by the test. */
export const TaskV1 = z.object(taskFields).passthrough();
export const ProjectV1 = z.object(projectFields).passthrough();
/** v2 forbids additional properties (`additionalProperties: false` in the OpenAPI document). */
export const TaskV2 = z.object({ ...v2, ...taskFields }).strict();
export const ProjectV2 = z.object({ ...v2, ...projectFields }).strict();
/** `GET /api/v2/tasks/{id}` answers with `TaskReadOneBody` = Task plus `max_permission` (the caller's level on the task). */
export const TaskReadV2 = z.object({ ...v2, ...taskFields, max_permission: z.number().int().nullable().optional() }).strict();

/** v1 error body: `{code, message}`; `details` appears on a trashed task (code 4040). Paging errors carry no code (O-06). */
export const ErrorV1 = z.object({ code: z.number().int(), message: z.string(), details: z.any().optional() }).strict();
export const ErrorV1NoCode = z.object({ message: z.string() }).strict();
/** v2 problem document (RFC 9457) as declared by `VikunjaErrorModel`. */
export const ErrorV2 = z
  .object({
    ...v2,
    title: z.string(),
    status: z.number().int(),
    detail: z.string().optional(),
    code: z.number().int().optional(),
    details: z.any().optional(),
    errors: z.array(z.object({ location: z.string().optional(), message: z.string().optional(), value: z.any().optional() })).nullable().optional(),
    i18n_params: z.any().optional(),
    instance: z.string().optional(),
    type: z.string().optional(),
  })
  .strict();

/** v2 list envelope (SRS-F-020.3): exactly these five keys plus `$schema`. */
export const PaginatedTaskV2 = z
  .object({
    ...v2,
    items: z.array(TaskV2).nullable(),
    page: z.number().int(),
    per_page: z.number().int(),
    total: z.number().int(),
    total_pages: z.number().int(),
  })
  .strict();

export const SCHEMA_KEYS = {
  TaskV1: Object.keys(taskFields),
  ProjectV1: Object.keys(projectFields),
  TaskV2: ['$schema', ...Object.keys(taskFields)],
  ProjectV2: ['$schema', ...Object.keys(projectFields)],
  TaskReadV2: ['$schema', ...Object.keys(taskFields), 'max_permission'],
  PaginatedTaskV2: ['$schema', 'items', 'page', 'per_page', 'total', 'total_pages'],
  ErrorV2: ['$schema', 'title', 'status', 'detail', 'code', 'details', 'errors', 'i18n_params', 'instance', 'type'],
};

/** Parses with Zod and throws a readable message (path and issue) instead of a bare ZodError. */
export function parse<T>(schema: z.ZodType<T>, value: unknown, label: string): T {
  const result = schema.safeParse(value);
  if (!result.success) {
    const issues = result.error.issues.slice(0, 8).map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`).join('; ');
    throw new Error(`${label} does not satisfy its schema: ${issues}`);
  }
  return result.data;
}
