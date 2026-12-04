import { expect, Locator, Page } from '@playwright/test';

/** List and view switcher of a project. Locators use roles and accessible names only (design section 2). */
export class ProjectPage {
  constructor(private readonly page: Page) {}

  async open(projectId: number): Promise<void> {
    await this.page.goto(`/projects/${projectId}`);
    await expect(this.addTaskBox).toBeVisible();
  }
  get addTaskBox(): Locator { return this.page.getByRole('textbox', { name: 'Add a task…' }); }
  taskLink(taskTitle: string): Locator { return this.page.getByRole('link', { name: taskTitle }); }
  doneCheckbox(taskTitle: string): Locator { return this.page.getByRole('checkbox', { name: `Mark '${taskTitle}' as done` }); }

  async addTask(taskTitle: string): Promise<void> {
    await this.addTaskBox.fill(taskTitle);
    await this.addTaskBox.press('Enter');
    await expect(this.taskLink(taskTitle)).toBeVisible();
  }
  async openView(name: 'List' | 'Gantt' | 'Table' | 'Kanban'): Promise<void> {
    await this.page.getByRole('main').getByRole('link', { name, exact: true }).click();
  }
  get denied(): Locator { return this.page.getByText(/not allowed|don't have the permission|permission|forbidden/i).first(); }
}
