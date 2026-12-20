"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DailyGameCheck = void 0;
exports.dailyGameCheckDate = dailyGameCheckDate;
const node_crypto_1 = require("node:crypto");
const promises_1 = require("node:fs/promises");
const node_path_1 = require("node:path");
const clock = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23",
});
function dailyGameCheckDate(now) {
    const parts = Object.fromEntries(clock.formatToParts(now).map((part) => [part.type, part.value]));
    return Number(parts.hour) >= 18 ? `${parts.year}-${parts.month}-${parts.day}` : null;
}
/** Checks once per São Paulo calendar day, including after an app restart. */
class DailyGameCheck {
    filePath;
    ready;
    run;
    now;
    #timer;
    #busy = false;
    #lastDate = null;
    constructor(filePath, ready, run, now = () => new Date()) {
        this.filePath = filePath;
        this.ready = ready;
        this.run = run;
        this.now = now;
    }
    async start() {
        try {
            this.#lastDate = (await (0, promises_1.readFile)(this.filePath, "utf8")).trim();
        }
        catch (error) {
            if (!(typeof error === "object" && error !== null && "code" in error && error.code === "ENOENT"))
                throw error;
        }
        this.#timer = setInterval(() => { void this.tick().catch(console.error); }, 30_000);
        this.#timer.unref?.();
        await this.tick();
    }
    stop() {
        if (this.#timer)
            clearInterval(this.#timer);
        this.#timer = undefined;
    }
    async tick() {
        const date = dailyGameCheckDate(this.now());
        if (!date || date === this.#lastDate || this.#busy || !this.ready())
            return;
        this.#busy = true;
        try {
            await (0, promises_1.mkdir)((0, node_path_1.dirname)(this.filePath), { recursive: true });
            const temporary = `${this.filePath}.${(0, node_crypto_1.randomUUID)()}.tmp`;
            await (0, promises_1.writeFile)(temporary, date, { mode: 0o600 });
            await (0, promises_1.rename)(temporary, this.filePath);
            this.#lastDate = date;
            await this.run();
        }
        finally {
            this.#busy = false;
        }
    }
}
exports.DailyGameCheck = DailyGameCheck;
//# sourceMappingURL=daily-game-check.js.map