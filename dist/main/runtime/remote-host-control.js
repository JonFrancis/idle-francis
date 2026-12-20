"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.HttpHostControlClient = exports.DEFAULT_HOST_COORDINATOR_ORIGIN = void 0;
const game_library_js_1 = require("../games/game-library.js");
const host_control_js_1 = require("./host-control.js");
exports.DEFAULT_HOST_COORDINATOR_ORIGIN = "https://jonfrancisserver.tail74b2f3.ts.net:8443";
class HttpHostControlClient {
    fetcher;
    #origin;
    constructor(origin = process.env.IDLE_FRANCIS_COORDINATOR_ORIGIN ?? exports.DEFAULT_HOST_COORDINATOR_ORIGIN, fetcher = fetch) {
        this.fetcher = fetcher;
        const parsed = new URL(origin);
        if (parsed.protocol !== "https:" || !parsed.hostname.endsWith(".ts.net") || parsed.pathname !== "/"
            || parsed.username || parsed.password || parsed.search || parsed.hash) {
            throw new Error("O controle do computador precisa usar o painel privado HTTPS do Tailscale.");
        }
        this.#origin = parsed.origin;
    }
    poll(gameKeys = [], huntAccounts = []) {
        return this.#request("/api/host-control/poll", "POST", { host: "windows", gameKeys, huntAccounts });
    }
    setPokeIdleAutoHuntMode(key, mode) {
        return this.#request("/api/host-control/hunt", "POST", { key, mode });
    }
    setGamePower(gameKey, enabled) {
        return this.#request("/api/host-control/power", "POST", { gameKey, enabled });
    }
    acknowledgeGamePower(gameKey, id) {
        return this.#request("/api/host-control/power-ack", "POST", { host: "windows", gameKey, id });
    }
    requestSwitch(target) {
        return this.#request("/api/host-control/switch", "POST", { target });
    }
    requestGameSwitch(gameKey, target) {
        return this.#request("/api/host-control/game", "POST", { gameKey, target });
    }
    acknowledgeStopped(transitionId) {
        return this.#request("/api/host-control/stopped", "POST", { host: "windows", transitionId });
    }
    acknowledgeStarted(transitionId) {
        return this.#request("/api/host-control/started", "POST", { host: "windows", transitionId });
    }
    async #request(path, method = "GET", body) {
        const response = await this.fetcher(new URL(path, this.#origin), {
            method,
            cache: "no-store",
            redirect: "error",
            signal: AbortSignal.timeout(5_000),
            ...(body === undefined ? {} : {
                headers: { "content-type": "application/json" },
                body: JSON.stringify(body),
            }),
        });
        let result;
        try {
            result = await response.json();
        }
        catch {
            throw new Error("O controle do Ubuntu retornou uma resposta inválida.");
        }
        if (!response.ok) {
            const message = typeof result === "object" && result !== null && "error" in result
                && typeof result.error === "string" ? result.error : "O controle privado do Ubuntu recusou a solicitação.";
            throw new Error(message);
        }
        if (!isHostControlStatus(result))
            throw new Error("O controle do Ubuntu retornou um estado inválido.");
        return result;
    }
}
exports.HttpHostControlClient = HttpHostControlClient;
function isHostControlStatus(value) {
    if (typeof value !== "object" || value === null)
        return false;
    const candidate = value;
    if (candidate.pokeIdleHuntModes !== undefined && !(0, host_control_js_1.validHuntModes)(candidate.pokeIdleHuntModes))
        return false;
    if (candidate.gamePower !== undefined) {
        if (typeof candidate.gamePower !== "object" || candidate.gamePower === null || Array.isArray(candidate.gamePower))
            return false;
        for (const [key, value] of Object.entries(candidate.gamePower)) {
            if (!(0, host_control_js_1.isGameControlKey)(key) || typeof value !== "object" || value === null)
                return false;
            const command = value;
            if (typeof command.enabled !== "boolean" || typeof command.pending !== "boolean" || typeof command.id !== "string" || !command.id)
                return false;
        }
    }
    if (candidate.pokeIdleAutoHuntMode !== undefined && !(0, game_library_js_1.isPokeIdleAutoHuntMode)(candidate.pokeIdleAutoHuntMode))
        return false;
    if (typeof candidate.connected !== "boolean"
        || (candidate.activeHost !== null && candidate.activeHost !== "windows" && candidate.activeHost !== "ubuntu")
        || !["active", "stopping", "starting", "unknown"].includes(String(candidate.phase))
        || typeof candidate.hosts !== "object" || candidate.hosts === null
        || !("ubuntu" in candidate.hosts) || typeof candidate.hosts.ubuntu !== "boolean"
        || !("windows" in candidate.hosts) || typeof candidate.hosts.windows !== "boolean"
        || (candidate.error !== null && typeof candidate.error !== "string"))
        return false;
    if (candidate.gamePower !== undefined) {
        if (typeof candidate.gamePower !== "object" || candidate.gamePower === null || Array.isArray(candidate.gamePower))
            return false;
        for (const [key, value] of Object.entries(candidate.gamePower)) {
            if (!(0, host_control_js_1.isGameControlKey)(key) || typeof value !== "object" || value === null)
                return false;
            const command = value;
            if (typeof command.enabled !== "boolean" || typeof command.pending !== "boolean" || typeof command.id !== "string" || !command.id)
                return false;
        }
    }
    if (candidate.gameHosts !== undefined) {
        if (typeof candidate.gameHosts !== "object" || candidate.gameHosts === null
            || !Object.entries(candidate.gameHosts).every(([key, host]) => (0, host_control_js_1.isGameControlKey)(key) && (0, host_control_js_1.isHostKind)(host)))
            return false;
    }
    if (candidate.gameKeys !== undefined) {
        if (typeof candidate.gameKeys !== "object" || candidate.gameKeys === null)
            return false;
        const keys = candidate.gameKeys;
        if (![keys.ubuntu, keys.windows].every((items) => Array.isArray(items) && items.every(host_control_js_1.isGameControlKey)))
            return false;
    }
    if (candidate.phase === "active")
        return candidate.activeHost !== null && candidate.transition === null;
    if (candidate.phase === "unknown")
        return candidate.activeHost === null && candidate.transition === null;
    if (typeof candidate.transition !== "object" || candidate.transition === null)
        return false;
    const transition = candidate.transition;
    if (typeof transition.id !== "string" || !transition.id || transition.id.length > 80
        || (transition.fromHost !== "windows" && transition.fromHost !== "ubuntu")
        || (transition.toHost !== "windows" && transition.toHost !== "ubuntu")
        || transition.fromHost === transition.toHost)
        return false;
    if (transition.gameKey !== undefined && !(0, host_control_js_1.isGameControlKey)(transition.gameKey))
        return false;
    if (transition.gameKey !== undefined) {
        const gameHosts = candidate.gameHosts;
        const gameKeys = candidate.gameKeys;
        const expectedGameHost = candidate.phase === "stopping" ? transition.fromHost : transition.toHost;
        return candidate.activeHost !== null
            && gameHosts?.[transition.gameKey] === expectedGameHost
            && Array.isArray(gameKeys?.ubuntu) && gameKeys.ubuntu.includes(transition.gameKey)
            && Array.isArray(gameKeys?.windows) && gameKeys.windows.includes(transition.gameKey);
    }
    return candidate.phase === "stopping"
        ? candidate.activeHost === transition.fromHost
        : candidate.activeHost === transition.toHost;
}
//# sourceMappingURL=remote-host-control.js.map