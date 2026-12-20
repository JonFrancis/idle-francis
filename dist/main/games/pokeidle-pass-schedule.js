"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.nextPokeIdlePassRun = nextPokeIdlePassRun;
const TIME_ZONE = "America/Sao_Paulo";
const RUN_HOUR = 14;
const RUN_MINUTE = 30;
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
function nextPokeIdlePassRun(now) {
    const parts = timeZoneParts(now);
    let next = timeZoneInstant(Number(parts.year), Number(parts.month), Number(parts.day), RUN_HOUR, RUN_MINUTE);
    if (next.getTime() <= now.getTime()) {
        const tomorrow = new Date(Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day) + 1));
        next = timeZoneInstant(tomorrow.getUTCFullYear(), tomorrow.getUTCMonth() + 1, tomorrow.getUTCDate(), RUN_HOUR, RUN_MINUTE);
    }
    return next;
}
//# sourceMappingURL=pokeidle-pass-schedule.js.map