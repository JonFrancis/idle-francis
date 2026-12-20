import type { GameGroup } from "../games/game-library.js";

export async function restoreGameSessions(
  enabled: boolean,
  groups: readonly GameGroup[],
  start: (accountId: string) => Promise<unknown>,
): Promise<void> {
  if (!enabled) return;
  for (const group of groups) {
    for (const account of group.accounts) {
      try {
        await start(account.id);
      } catch {
        // The coordinator retains each failure; continue restoring the remaining accounts.
      }
    }
  }
}
