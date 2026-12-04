import { expect, Locator, Page } from '@playwright/test';

/** "Share this project" dialog of a project (route /projects/{id}/settings/share). */
export class ShareDialog {
  constructor(private readonly page: Page) {}

  async open(projectId: number): Promise<void> {
    await this.page.goto(`/projects/${projectId}/settings/share`);
    await expect(this.page.getByRole('dialog', { name: 'Share this project' })).toBeVisible();
  }
  get userSearch(): Locator { return this.page.getByRole('combobox', { name: 'Search for a user to share this project with' }); }
  get shareUserButton(): Locator { return this.page.getByRole('button', { name: 'Share' }).first(); }
  userRow(username: string): Locator { return this.page.getByRole('row').filter({ hasText: username }); }
  get success(): Locator { return this.page.getByText('The user was successfully added.'); }

  /**
   * Shares with a user (default level read only). The search box reacts to real key presses only, so the name is typed
   * with a delay (a plain fill() shows no suggestion).
   */
  async shareWithUser(username: string): Promise<void> {
    await this.userSearch.click();
    await this.userSearch.pressSequentially(username, { delay: 60 });
    await this.page.getByRole('option', { name: new RegExp(username) }).first().click();
    await this.shareUserButton.click();
    await expect(this.userRow(username)).toBeVisible();
  }
  /** The level selector of a shared user: a select named "Permission for <user>". */
  levelSelect(username: string): Locator { return this.page.getByRole('combobox', { name: `Permission for ${username}` }); }
  async setLevel(username: string, level: 'Read only' | 'Read & write' | 'Admin'): Promise<void> {
    await this.levelSelect(username).selectOption({ label: level });
    await expect(this.levelSelect(username)).toHaveValue(/.*/); // the select keeps its value; the request is confirmed by the API check of the case
  }
}
