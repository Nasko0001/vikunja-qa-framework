import { expect, Locator, Page } from '@playwright/test';

/** Detail page of a task. */
export class TaskPage {
  constructor(private readonly page: Page) {}

  async open(taskId: number): Promise<void> {
    await this.page.goto(`/tasks/${taskId}`);
    await expect(this.heading).toBeVisible();
  }
  get heading(): Locator { return this.page.getByRole('heading', { level: 1 }); }
  get markDoneButton(): Locator { return this.page.getByRole('button', { name: 'Mark task done!' }); }
  get markUndoneButton(): Locator { return this.page.getByRole('button', { name: /mark as undone|mark task as undone|undone/i }); }
  get doneBadge(): Locator { return this.page.getByText(/^Done$/).first(); }
  get bucket(): Locator { return this.page.getByRole('button', { name: /^Kanban bucket:/ }); }

  async markDone(): Promise<void> {
    await this.markDoneButton.click();
    await expect(this.markDoneButton).toBeHidden();
  }
}
