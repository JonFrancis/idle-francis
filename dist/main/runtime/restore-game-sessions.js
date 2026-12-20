"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.restoreGameSessions = restoreGameSessions;
async function restoreGameSessions(enabled, groups, start) {
    if (!enabled)
        return;
    for (const group of groups) {
        for (const account of group.accounts) {
            try {
                await start(account.id);
            }
            catch {
                // The coordinator retains each failure; continue restoring the remaining accounts.
            }
        }
    }
}
//# sourceMappingURL=restore-game-sessions.js.map