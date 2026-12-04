/**
 * Polls a condition until it returns a truthy value (QAP section 4: no fixed sleeps). On timeout the error carries
 * the last observed value, so a failure explains itself.
 */
export async function waitFor<T>(
  description: string,
  probe: () => Promise<T | false | null | undefined>,
  { timeoutMs = 30_000, intervalMs = 500 }: { timeoutMs?: number; intervalMs?: number } = {},
): Promise<T> {
  const start = Date.now();
  let last: unknown;
  for (;;) {
    const value = await probe();
    if (value) return value as T;
    last = value;
    if (Date.now() - start > timeoutMs) throw new Error(`Timed out after ${timeoutMs} ms waiting for ${description} (last value: ${JSON.stringify(last)})`);
    await new Promise((r) => setTimeout(r, intervalMs));
  }
}
