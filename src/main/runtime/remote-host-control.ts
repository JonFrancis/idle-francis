import { isPokeIdleAutoHuntMode, type PokeIdleAutoHuntMode } from "../games/game-library.js";
import type { PokeIdlePassSchedule } from "../games/pokeidle-pass-schedule.js";
import type { GrandLineDailyRewardSchedule } from "../games/grand-line-daily-reward-schedule.js";
import { isGrandLineDailyRewardSchedule } from "../games/grand-line-daily-reward-schedule.js";
import type { HuntAccountPreference } from "../games/pokeidle-hunt-sync.js";
import type { HostKind } from "./runtime-coordinator.js";
import { isGameControlKey, isHostKind, validHuntModes, type HostControlStatus, type HostControlTransport } from "./host-control.js";

export const DEFAULT_HOST_COORDINATOR_ORIGIN = "https://jonfrancisserver.tail74b2f3.ts.net:8443";

export class HttpHostControlClient implements HostControlTransport {
  readonly #origin: string;

  constructor(
    origin = process.env.IDLE_FRANCIS_COORDINATOR_ORIGIN ?? DEFAULT_HOST_COORDINATOR_ORIGIN,
    private readonly fetcher: typeof fetch = fetch,
  ) {
    const parsed = new URL(origin);
    if (parsed.protocol !== "https:" || !parsed.hostname.endsWith(".ts.net") || parsed.pathname !== "/"
      || parsed.username || parsed.password || parsed.search || parsed.hash) {
      throw new Error("O controle do computador precisa usar o painel privado HTTPS do Tailscale.");
    }
    this.#origin = parsed.origin;
  }

  poll(gameKeys: readonly string[] = [], huntAccounts: HuntAccountPreference[] = []): Promise<HostControlStatus> {
    return this.#request("/api/host-control/poll", "POST", { host: "windows", gameKeys, huntAccounts });
  }

  setPokeIdleAutoHuntMode(key: string, mode: PokeIdleAutoHuntMode): Promise<HostControlStatus> {
    return this.#request("/api/host-control/hunt", "POST", { key, mode });
  }

  setPokeIdlePassSchedule(schedule: PokeIdlePassSchedule): Promise<HostControlStatus> {
    return this.#request("/api/host-control/pokeidle-pass", "POST", { schedule });
  }

  setGrandLineDailyRewardSchedule(schedule: GrandLineDailyRewardSchedule): Promise<HostControlStatus> {
    return this.#request("/api/host-control/grandline-daily-reward", "POST", { schedule });
  }

  setGamePower(gameKey: string, enabled: boolean): Promise<HostControlStatus> {
    return this.#request("/api/host-control/power", "POST", { gameKey, enabled });
  }

  acknowledgeGamePower(gameKey: string, id: string): Promise<HostControlStatus> {
    return this.#request("/api/host-control/power-ack", "POST", { host: "windows", gameKey, id });
  }

  requestSwitch(target: HostKind): Promise<HostControlStatus> {
    return this.#request("/api/host-control/switch", "POST", { target });
  }

  requestGameSwitch(gameKey: string, target: HostKind): Promise<HostControlStatus> {
    return this.#request("/api/host-control/game", "POST", { gameKey, target });
  }

  acknowledgeStopped(transitionId: string): Promise<HostControlStatus> {
    return this.#request("/api/host-control/stopped", "POST", { host: "windows", transitionId });
  }

  acknowledgeStarted(transitionId: string): Promise<HostControlStatus> {
    return this.#request("/api/host-control/started", "POST", { host: "windows", transitionId });
  }

  async #request(path: string, method = "GET", body?: unknown): Promise<HostControlStatus> {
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
    let result: unknown;
    try { result = await response.json(); }
    catch { throw new Error("O controle do Ubuntu retornou uma resposta inválida."); }
    if (!response.ok) {
      const message = typeof result === "object" && result !== null && "error" in result
        && typeof result.error === "string" ? result.error : "O controle privado do Ubuntu recusou a solicitação.";
      throw new Error(message);
    }
    if (!isHostControlStatus(result)) throw new Error("O controle do Ubuntu retornou um estado inválido.");
    return result;
  }
}

function isHostControlStatus(value: unknown): value is HostControlStatus {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Record<string, unknown>;
  if (candidate.pokeIdleHuntModes !== undefined && !validHuntModes(candidate.pokeIdleHuntModes)) return false;
  if (candidate.grandLineDailyRewardSchedule !== undefined && !isGrandLineDailyRewardSchedule(candidate.grandLineDailyRewardSchedule)) return false;
  if (candidate.gamePower !== undefined) {
    if (typeof candidate.gamePower !== "object" || candidate.gamePower === null || Array.isArray(candidate.gamePower)) return false;
    for (const [key, value] of Object.entries(candidate.gamePower)) {
      if (!isGameControlKey(key) || typeof value !== "object" || value === null) return false;
      const command = value as Record<string, unknown>;
      if (typeof command.enabled !== "boolean" || typeof command.pending !== "boolean" || typeof command.id !== "string" || !command.id) return false;
    }
  }
  if (typeof candidate.connected !== "boolean"
    || (candidate.activeHost !== null && candidate.activeHost !== "windows" && candidate.activeHost !== "ubuntu")
    || !["active", "stopping", "starting", "unknown"].includes(String(candidate.phase))
    || typeof candidate.hosts !== "object" || candidate.hosts === null
    || !("ubuntu" in candidate.hosts) || typeof candidate.hosts.ubuntu !== "boolean"
    || !("windows" in candidate.hosts) || typeof candidate.hosts.windows !== "boolean"
    || (candidate.error !== null && typeof candidate.error !== "string")) return false;

  if (candidate.gamePower !== undefined) {
    if (typeof candidate.gamePower !== "object" || candidate.gamePower === null || Array.isArray(candidate.gamePower)) return false;
    for (const [key, value] of Object.entries(candidate.gamePower)) {
      if (!isGameControlKey(key) || typeof value !== "object" || value === null) return false;
      const command = value as Record<string, unknown>;
      if (typeof command.enabled !== "boolean" || typeof command.pending !== "boolean" || typeof command.id !== "string" || !command.id) return false;
    }
  }
  if (candidate.gameHosts !== undefined) {
    if (typeof candidate.gameHosts !== "object" || candidate.gameHosts === null
      || !Object.entries(candidate.gameHosts).every(([key, host]) => isGameControlKey(key) && isHostKind(host))) return false;
  }
  if (candidate.gameKeys !== undefined) {
    if (typeof candidate.gameKeys !== "object" || candidate.gameKeys === null) return false;
    const keys = candidate.gameKeys as Record<string, unknown>;
    if (![keys.ubuntu, keys.windows].every((items) => Array.isArray(items) && items.every(isGameControlKey))) return false;
  }

  if (candidate.phase === "active") return candidate.activeHost !== null && candidate.transition === null;
  if (candidate.phase === "unknown") return candidate.activeHost === null && candidate.transition === null;
  if (typeof candidate.transition !== "object" || candidate.transition === null) return false;
  const transition = candidate.transition as Record<string, unknown>;
  if (typeof transition.id !== "string" || !transition.id || transition.id.length > 80
    || (transition.fromHost !== "windows" && transition.fromHost !== "ubuntu")
    || (transition.toHost !== "windows" && transition.toHost !== "ubuntu")
    || transition.fromHost === transition.toHost) return false;
  if (transition.gameKey !== undefined && !isGameControlKey(transition.gameKey)) return false;
  if (transition.gameKey !== undefined) {
    const gameHosts = candidate.gameHosts as Record<string, unknown> | undefined;
    const gameKeys = candidate.gameKeys as Record<string, unknown> | undefined;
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
