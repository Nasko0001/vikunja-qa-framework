import { expect, Locator, Page } from '@playwright/test';

/** The Kanban view: columns (buckets), cards and drag and drop with explicit mouse steps. */
export class KanbanBoard {
  constructor(private readonly page: Page) {}

  async open(projectId: number, viewId: number): Promise<void> {
    await this.page.goto(`/projects/${projectId}/${viewId}`);
    await expect(this.columnHeading('To-Do')).toBeVisible();
    // The cards are drawn before the page has finished loading; a drag started then can be ignored (seen on WebKit).
    await this.page.waitForLoadState('networkidle');
  }
  columnHeading(name: string): Locator { return this.page.getByRole('heading', { name, level: 2, exact: true }); }
  column(name: string): Locator { return this.page.getByRole('main').getByRole('listitem').filter({ has: this.columnHeading(name) }).first(); }
  card(cardTitle: string): Locator { return this.page.getByRole('heading', { name: cardTitle, level: 3 }); }
  cardIn(column: string, cardTitle: string): Locator { return this.column(column).getByRole('heading', { name: cardTitle, level: 3 }); }
  /** A column at its limit shows its counter and the text "Limit reached" (observed: no error message is shown on a refused drop). */
  limitReached(column: string): Locator { return this.column(column).getByText(/Limit reached/); }

  /**
   * Drags a card to a column with mouse down, intermediate moves and mouse up: a single dragTo() does not trigger the
   * drag library of the board. `settleMs` lets the interface send its request.
   */
  async drag(cardTitle: string, toColumn: string, settleMs = 1200): Promise<void> {
    const from = await this.card(cardTitle).boundingBox();
    const to = await this.columnHeading(toColumn).boundingBox();
    if (!from || !to) throw new Error(`drag: cannot locate the card "${cardTitle}" or the column "${toColumn}"`);
    const { mouse } = this.page;
    await mouse.move(from.x + 20, from.y + 10);
    await mouse.down();
    await mouse.move(from.x + 40, from.y + 30, { steps: 5 });
    await mouse.move(to.x + 60, to.y + 120, { steps: 20 });
    await mouse.move(to.x + 62, to.y + 125, { steps: 5 });
    await mouse.up();
    await this.page.waitForTimeout(settleMs);
  }
}
