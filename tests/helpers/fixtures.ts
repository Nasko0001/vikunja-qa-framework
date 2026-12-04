import { projectTitle, taskTitle } from './factories';
import { kanban } from './services/kanban';
import { projects } from './services/projects';
import { tasks } from './services/tasks';
import { Teardown } from './teardown';

/** Creates a project and registers its deletion in the teardown registry the moment it exists (README 1.4). */
export async function newProject(cleanup: Teardown, token: string, label = 'project', parent = 0): Promise<number> {
  const res = await projects.create(token, projectTitle(label), parent);
  if (res.status !== 201) throw new Error(`fixture: project creation answered ${res.status}: ${JSON.stringify(res.data)}`);
  cleanup.project(token, res.data.id);
  return res.data.id;
}

export async function newTask(token: string, projectId: number, label = 'task', extra: Record<string, unknown> = {}): Promise<number> {
  const res = await tasks.create(token, projectId, taskTitle(label), extra);
  if (res.status !== 201) throw new Error(`fixture: task creation answered ${res.status}: ${JSON.stringify(res.data)}`);
  return res.data.id;
}

/** Project with its Kanban view; the default and done bucket ids come from the view. */
export async function newKanbanProject(cleanup: Teardown, token: string, label = 'kanban') {
  const id = await newProject(cleanup, token, label);
  const view = await kanban.view(token, id);
  return { id, view };
}

/** Status codes of a list of requests, for decision tables. */
export const statuses = (...responses: Array<{ status: number }>): number[] => responses.map((r) => r.status);
