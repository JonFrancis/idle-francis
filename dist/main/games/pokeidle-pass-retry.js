"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.POKEIDLE_PASS_MAX_ATTEMPTS = exports.POKEIDLE_PASS_RETRY_DELAY_MS = void 0;
exports.shouldRetryPokeIdlePassRun = shouldRetryPokeIdlePassRun;
exports.POKEIDLE_PASS_RETRY_DELAY_MS = 5 * 60 * 1000;
exports.POKEIDLE_PASS_MAX_ATTEMPTS = 10;
const completedResults = new Set(["claimed", "already-claimed", "max-attempts"]);
function shouldRetryPokeIdlePassRun(results) {
    return results.some((result) => !completedResults.has(result));
}
//# sourceMappingURL=pokeidle-pass-retry.js.map