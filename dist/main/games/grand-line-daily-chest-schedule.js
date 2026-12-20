"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.GRAND_LINE_DAILY_CHEST_INITIAL_DELAY_MS = exports.GRAND_LINE_DAILY_CHEST_MAX_ATTEMPTS = exports.GRAND_LINE_DAILY_CHEST_RETRY_MS = void 0;
exports.grandLineDailyChestDateKey = grandLineDailyChestDateKey;
exports.nextGrandLineDailyChestRun = nextGrandLineDailyChestRun;
exports.grandLineDailyChestRetryDelayMs = grandLineDailyChestRetryDelayMs;
exports.shouldResetGrandLineDailyChestState = shouldResetGrandLineDailyChestState;
exports.grandLineDailyChestScheduleDelayMs = grandLineDailyChestScheduleDelayMs;
const TIME_ZONE = "America/Sao_Paulo";
exports.GRAND_LINE_DAILY_CHEST_RETRY_MS = 5 * 60 * 1000;
exports.GRAND_LINE_DAILY_CHEST_MAX_ATTEMPTS = 10;
exports.GRAND_LINE_DAILY_CHEST_INITIAL_DELAY_MS = 5 * 60 * 1000;
const timeFormatter = new Intl.DateTimeFormat("en-US", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
});
function timeZoneParts(date) {
    return Object.fromEntries(timeFormatter.formatToParts(date)
        .filter((part) => part.type !== "literal")
        .map((part) => [part.type, part.value]));
}
function timeZoneInstant(year, month, day, hour, minute) {
    const targetAsUtc = Date.UTC(year, month - 1, day, hour, minute);
    let guess = targetAsUtc;
    for (let attempt = 0; attempt < 4; attempt += 1) {
        const parts = timeZoneParts(new Date(guess));
        const observedAsUtc = Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day), Number(parts.hour), Number(parts.minute), Number(parts.second));
        const adjustment = targetAsUtc - observedAsUtc;
        if (adjustment === 0)
            break;
        guess += adjustment;
    }
    return new Date(guess);
}
function grandLineDailyChestDateKey(date) {
    const parts = timeZoneParts(date);
    return `${parts.year}-${parts.month}-${parts.day}`;
}
/** The recurring daily check starts five minutes after the game's midnight reset. */
function nextGrandLineDailyChestRun(now) {
    const parts = timeZoneParts(now);
    let next = timeZoneInstant(Number(parts.year), Number(parts.month), Number(parts.day), 0, 5);
    if (next.getTime() <= now.getTime()) {
        const tomorrow = new Date(Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day) + 1));
        next = timeZoneInstant(tomorrow.getUTCFullYear(), tomorrow.getUTCMonth() + 1, tomorrow.getUTCDate(), 0, 5);
    }
    return next;
}
function grandLineDailyChestRetryDelayMs(lastAttemptAt, now) {
    return Math.max(0, exports.GRAND_LINE_DAILY_CHEST_RETRY_MS - (now.getTime() - lastAttemptAt));
}
function shouldResetGrandLineDailyChestState(state, today) {
    return state.date !== today && state.status !== "paused";
}
function grandLineDailyChestScheduleDelayMs(state, now) {
    if (state.status === "paused")
        return undefined;
    if (state.status !== "pending")
        return nextGrandLineDailyChestRun(now).getTime() - now.getTime();
    if (state.attempts === 0)
        return exports.GRAND_LINE_DAILY_CHEST_INITIAL_DELAY_MS;
    return grandLineDailyChestRetryDelayMs(state.lastAttemptAt ?? now.getTime(), now);
}
//# sourceMappingURL=grand-line-daily-chest-schedule.js.map