/**
 * The error of the first query that has nothing to show. A refresh that fails (no internet) while the
 * numbers are already on screen is not a reason to close the form: typing must go on.
 */
export function loadError(...queries: { error: Error | null; data: unknown }[]): Error | null {
  return queries.find((q) => q.error && q.data === undefined)?.error ?? null;
}
