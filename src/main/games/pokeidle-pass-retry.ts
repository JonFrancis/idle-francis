export const POKEIDLE_PASS_RETRY_DELAY_MS = 5 * 60 * 1000;
export const POKEIDLE_PASS_MAX_ATTEMPTS = 10;

const completedResults = new Set(["claimed", "already-claimed", "max-attempts"]);

export function shouldRetryPokeIdlePassRun(results: readonly string[]): boolean {
  return results.some((result) => !completedResults.has(result));
}
