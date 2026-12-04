import { call } from './http';

/**
 * Registry of cleanup actions (QAP section 4). Actions run in reverse order of registration and every
 * failure is swallowed (Promise.allSettled semantics) so that one failed cleanup never hides the others.
 */
export class Teardown {
  private jobs: Array<() => Promise<unknown>> = [];

  add(job: () => Promise<unknown>): void {
    this.jobs.push(job);
  }
  project(token: string, id: number): void {
    this.add(() => call('v1', 'delete', `/projects/${id}`, token));
  }
  task(token: string, id: number): void {
    this.add(() => call('v1', 'delete', `/tasks/${id}`, token));
  }
  team(token: string, id: number): void {
    this.add(() => call('v1', 'delete', `/teams/${id}`, token));
  }
  label(token: string, id: number): void {
    this.add(() => call('v1', 'delete', `/labels/${id}`, token));
  }
  apiToken(token: string, id: number): void {
    this.add(() => call('v1', 'delete', `/tokens/${id}`, token));
  }
  /** Runs in reverse order of registration. Jobs run one after another: a project must go before its parent is touched. */
  async run(): Promise<void> {
    const jobs = this.jobs.splice(0).reverse();
    for (const job of jobs) await Promise.allSettled([job()]);
  }
}
