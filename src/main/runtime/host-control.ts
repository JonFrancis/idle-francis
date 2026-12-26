import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import type { HostKind } from "./runtime-coordinator.js";
import { isPokeIdleAutoHuntMode, type PokeIdleAutoHuntMode } from "../games/game-library.js";
import { isHuntAccountKey, type HuntAccountPreference } from "../games/pokeidle-hunt-sync.js";
import { DEFAULT_POKEIDLE_PASS_SCHEDULE, isPokeIdlePassSchedule, type PokeIdlePassSchedule } from "../games/pokeidle-pass-schedule.js";
import { DEFAULT_GRAND_LINE_DAILY_REWARD_SCHEDULE, isGrandLineDailyRewardSchedule, type GrandLineDailyRewardSchedule } from "../games/grand-line-daily-reward-schedule.js";
import type { GrandLineDailyRewardReport, GrandLineDailyRewardValidation } from "../games/grand-line-daily-reward-validation.js";

export type HuntModes = Record<string, PokeIdleAutoHuntMode>;

export function validHuntAccounts(value: unknown): value is HuntAccountPreference[] {
  return Array.isArray(value) && value.length <= 200 && value.every((item) =>
    typeof item === "object" && item !== null && isHuntAccountKey(item.key) && isPokeIdleAutoHuntMode(item.mode))
    && new Set(value.map((item) => item.key)).size === value.length;
}

export function validHuntModes(value: unknown): value is HuntModes {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    && Object.entries(value).every(([key, mode]) => isHuntAccountKey(key) && isPokeIdleAutoHuntMode(mode));
}

export interface GamePowerCommand {
  enabled: boolean;
  id: string;
  pending: boolean;
}

export type HostControlPhase = "active" | "stopping" | "starting";


export interface HostControlTransition {
  id: string;
  fromHost: HostKind;
  toHost: HostKind;
  /** Missing only on a transition created by the previous global protocol. */
  gameKey?: string;
  batchId?: string;
}

export interface HostControlBatch {
  id: string;
  targetHost: HostKind;
  gameKeys: string[];
  index: number;
}

export interface HostControlRecord {
  version: 2;
  pokeIdleHuntModes?: HuntModes;
  pokeIdlePassSchedule?: PokeIdlePassSchedule;
  grandLineDailyRewardSchedule?: GrandLineDailyRewardSchedule;
  grandLineDailyRewardValidation?: GrandLineDailyRewardValidation;
  revision: number;
  phase: HostControlPhase;
  /** Default host for games without an individual assignment. */
  activeHost: HostKind;
  transition: HostControlTransition | null;
  lastTransitionId: string | null;
  lastTransitionHost: HostKind | null;
  gameHosts: Record<string, HostKind>;
  gameKeys: Record<HostKind, string[]>;
  knownHosts: Record<HostKind, boolean>;
  gamePower?: Record<string, GamePowerCommand>;
  batch: HostControlBatch | null;
}

export interface HostControlStatus {
  pokeIdleHuntModes?: HuntModes;
  pokeIdlePassSchedule?: PokeIdlePassSchedule;
  grandLineDailyRewardSchedule?: GrandLineDailyRewardSchedule;
  grandLineDailyRewardValidation?: GrandLineDailyRewardValidation;
  connected: boolean;
  activeHost: HostKind | null;
  phase: HostControlPhase | "unknown";
  transition: HostControlTransition | null;
  hosts: Record<HostKind, boolean>;
  error: string | null;
  gameHosts?: Record<string, HostKind>;
  gameKeys?: Record<HostKind, string[]>;
  allGamesOnHost?: Record<HostKind, boolean>;
  gamePower?: Record<string, GamePowerCommand>;
}

export interface HostControlActions {
  stopAllGameSessions(): Promise<void>;
  startAllGameSessions(): Promise<void>;
  stopGameGroupSessions?(gameKey: string): Promise<void>;
  startGameGroupSessions?(gameKey: string): Promise<void>;
  startAssignedGameSessions?(host: HostKind): Promise<void>;
}

export class HostControlFileStore {
  #record: HostControlRecord | null = null;
  #pending: Promise<unknown> = Promise.resolve();

  constructor(private readonly filePath: string) {}

  async load(): Promise<HostControlRecord> {
    let migrated = false;
    try {
      const parsed: unknown = JSON.parse(await readFile(this.filePath, "utf8"));
      if (isLegacyHostControlRecord(parsed)) {
        this.#record = migrateRecord(parsed);
        migrated = true;
      } else if (isHostControlRecord(parsed)) {
        this.#record = parsed.lastTransitionHost === undefined
          ? { ...parsed, lastTransitionHost: parsed.lastTransitionId ? parsed.activeHost : null }
          : parsed;
        migrated = parsed.lastTransitionHost === undefined;
      }
      else throw new Error("O controle dos computadores está inválido.");
      // Discard the obsolete global preference while retaining per-account criteria.
      if ("pokeIdleAutoHuntMode" in this.#record!) {
        delete (this.#record as HostControlRecord & { pokeIdleAutoHuntMode?: unknown }).pokeIdleAutoHuntMode;
        migrated = true;
      }
      if (!this.#record!.pokeIdlePassSchedule) {
        this.#record!.pokeIdlePassSchedule = { ...DEFAULT_POKEIDLE_PASS_SCHEDULE };
        migrated = true;
      }
    } catch (error) {
      if (!isMissingFile(error)) throw error;
      this.#record = {
        version: 2,
        revision: 1,
        phase: "active",
        activeHost: "ubuntu",
        transition: null,
        lastTransitionId: null,
        lastTransitionHost: null,
        pokeIdlePassSchedule: { ...DEFAULT_POKEIDLE_PASS_SCHEDULE },
        grandLineDailyRewardSchedule: { ...DEFAULT_GRAND_LINE_DAILY_REWARD_SCHEDULE },
        gameHosts: {},
        gameKeys: { ubuntu: [], windows: [] },
        knownHosts: { ubuntu: true, windows: false },
        batch: null,
      };
      migrated = true;
    }
    if (migrated) await this.#persist(this.#record!);
    return this.snapshot();
  }

  snapshot(): HostControlRecord {
    if (!this.#record) throw new Error("O controle dos computadores ainda não foi carregado.");
    return cloneRecord(this.#record);
  }

  gameHost(gameKey: string): HostKind {
    return assignedHost(this.snapshot(), gameKey);
  }

  gameHostAssignments(): Record<string, HostKind> {
    const record = this.snapshot();
    const keys = new Set([...record.gameKeys.ubuntu, ...record.gameKeys.windows]);
    return Object.fromEntries([...keys].map((key) => [key, assignedHost(record, key)]));
  }

  canStartSessions(host: HostKind, gameKey?: string): boolean {
    const current = this.snapshot();
    if (gameKey && current.gamePower?.[gameKey]?.enabled === false) return false;
    if (gameKey === undefined) return current.phase === "active" && current.activeHost === host;
    if (current.phase === "active") return assignedHost(current, gameKey) === host;
    if (current.phase === "starting" && current.transition?.toHost === host) {
      return current.transition.gameKey === undefined || current.transition.gameKey === gameKey;
    }
    return false;
  }

  registerHuntAccounts(accounts: readonly HuntAccountPreference[]): Promise<HostControlRecord> {
    if (!validHuntAccounts(accounts)) return Promise.reject(new Error("Contas de Hunt inválidas."));
    return this.#update((current) => {
      const modes = { ...current.pokeIdleHuntModes };
      for (const { key, mode } of accounts) modes[key] ??= mode;
      if (current.pokeIdleHuntModes && Object.keys(modes).length === Object.keys(current.pokeIdleHuntModes).length) return current;
      return { ...current, pokeIdleHuntModes: modes, revision: current.revision + 1 };
    });
  }

  setPokeIdleAutoHuntMode(key: string, mode: PokeIdleAutoHuntMode): Promise<HostControlRecord> {
    if (!isHuntAccountKey(key) || !isPokeIdleAutoHuntMode(mode)) return Promise.reject(new Error("Critério de Hunt inválido."));
    return this.#update((current) => {
      if (!current.pokeIdleHuntModes?.[key]) throw new Error("Conta de Hunt ainda não sincronizada.");
      return current.pokeIdleHuntModes[key] === mode ? current : {
        ...current, pokeIdleHuntModes: { ...current.pokeIdleHuntModes, [key]: mode }, revision: current.revision + 1,
      };
    });
  }

  setPokeIdlePassSchedule(schedule: PokeIdlePassSchedule): Promise<HostControlRecord> {
    if (!isPokeIdlePassSchedule(schedule)) return Promise.reject(new Error("Configuração do Passe inválida."));
    return this.#update((current) => {
      const previous = current.pokeIdlePassSchedule ?? DEFAULT_POKEIDLE_PASS_SCHEDULE;
      if (previous.enabled === schedule.enabled && previous.time === schedule.time) return current;
      return { ...current, pokeIdlePassSchedule: { ...schedule }, revision: current.revision + 1 };
    });
  }

  setGrandLineDailyRewardSchedule(schedule: GrandLineDailyRewardSchedule): Promise<HostControlRecord> {
    if (!isGrandLineDailyRewardSchedule(schedule)) return Promise.reject(new Error("Configuração da Recompensa Diária inválida."));
    return this.#update((current) => {
      const previous = current.grandLineDailyRewardSchedule ?? DEFAULT_GRAND_LINE_DAILY_REWARD_SCHEDULE;
      if (previous.enabled === schedule.enabled && previous.time === schedule.time) return current;
      const { grandLineDailyRewardValidation: _validation, ...withoutValidation } = current;
      return { ...withoutValidation, grandLineDailyRewardSchedule: { ...schedule }, revision: current.revision + 1 };
    });
  }

  recordGrandLineDailyRewardReport(report: GrandLineDailyRewardReport): Promise<HostControlRecord> {
    if (!isGrandLineDailyRewardReport(report)) return Promise.reject(new Error("Resultado da Recompensa Diária inválido."));
    return this.#update((current) => {
      const validation = current.grandLineDailyRewardValidation ?? {
        startedAt: report.scheduledFor, accountIds: [report.accountId], reports: [],
      };
      const accountIds = [...new Set([...validation.accountIds, report.accountId])];
      const reports = validation.reports.filter((item) => item.scheduledFor >= validation.startedAt
        && item.scheduledFor < validation.startedAt + 7 * 24 * 60 * 60_000
        && !(item.accountId === report.accountId && item.scheduledFor === report.scheduledFor));
      return { ...current, grandLineDailyRewardValidation: {
        ...validation, accountIds, reports: [...reports, report].sort((a, b) => a.scheduledFor - b.scheduledFor || a.accountId.localeCompare(b.accountId)),
      }, revision: current.revision + 1 };
    });
  }

  reportGameKeys(host: HostKind, gameKeys: readonly string[]): Promise<HostControlRecord> {
    const normalized = normalizeGameKeys(gameKeys);
    return this.#update((current) => {
      if (current.knownHosts[host] && sameStrings(current.gameKeys[host], normalized)) return current;
      return {
        ...current,
        revision: current.revision + 1,
        gameKeys: { ...current.gameKeys, [host]: normalized },
        knownHosts: { ...current.knownHosts, [host]: true },
      };
    });
  }

  setGamePower(gameKey: string, enabled: boolean): Promise<HostControlRecord> {
    if (!isGameControlKey(gameKey) || typeof enabled !== "boolean") return Promise.reject(new Error("Jogo ou estado inválido."));
    return this.#update((current) => {
      if (current.phase !== "active") throw new Error("Aguarde a troca de computador.");
      if (!current.gameKeys.ubuntu.includes(gameKey) && !current.gameKeys.windows.includes(gameKey)) {
        throw new Error("Este jogo não está cadastrado no controle compartilhado.");
      }
      const previous = current.gamePower?.[gameKey];
      if ((previous?.enabled ?? true) === enabled) return current;

      return { ...current, revision: current.revision + 1,
        gamePower: { ...current.gamePower, [gameKey]: { enabled, id: randomUUID(), pending: true } } };
    });
  }

  acknowledgeGamePower(host: HostKind, gameKey: string, id: string): Promise<HostControlRecord> {
    return this.#update((current) => {
      const command = current.gamePower?.[gameKey];
      if (!command || command.id !== id || assignedHost(current, gameKey) !== host) {
        throw new Error("A confirmação de energia não corresponde ao jogo.");
      }
      if (!command.pending) return current;
      return { ...current, revision: current.revision + 1,
        gamePower: { ...current.gamePower, [gameKey]: { ...command, pending: false } } };
    });
  }

  requestSwitch(target: HostKind): Promise<HostControlRecord> {
    return this.#update((current) => {
      if (Object.values(current.gamePower ?? {}).some((command) => command.pending)) throw new Error("Aguarde a operação de energia dos jogos.");
      if (current.phase !== "active") {
        const legacyGlobalSwitch = !current.batch
          && current.transition?.gameKey === undefined
          && current.transition?.toHost === target;
        if (current.batch?.targetHost === target || legacyGlobalSwitch) return current;
        throw new Error("Uma troca de jogos ainda está em andamento.");
      }
      const keys = [...new Set([...current.gameKeys.ubuntu, ...current.gameKeys.windows])].sort();
      if (keys.length === 0) {
        if (current.activeHost === target && Object.keys(current.gameHosts).length === 0) return current;
        return {
          ...current,
          revision: current.revision + 1,
          phase: "stopping",
          transition: { id: randomUUID(), fromHost: current.activeHost, toHost: target },
          gameHosts: {},
          batch: null,
        };
      }
      assertHostCanRunAllGames(current, target, keys);
      const moving = keys.filter((key) => assignedHost(current, key) !== target);
      if (moving.length === 0) {
        return { ...current, revision: current.revision + 1, activeHost: target, gameHosts: {}, batch: null };
      }
      const batch: HostControlBatch = { id: randomUUID(), targetHost: target, gameKeys: moving, index: 0 };
      return beginGroupTransition({ ...current, batch }, moving[0]!, target, batch.id);
    });
  }

  requestGameSwitch(gameKey: string, target: HostKind): Promise<HostControlRecord> {
    if (!isGameControlKey(gameKey)) return Promise.reject(new Error("Jogo inválido."));
    return this.#update((current) => {
      if (current.phase !== "active") throw new Error("Aguarde a troca de jogos em andamento.");
      if (Object.values(current.gamePower ?? {}).some((command) => command.pending)) throw new Error("Aguarde a operação de energia dos jogos.");
      const knownHere = current.gameKeys.ubuntu.includes(gameKey) || current.gameKeys.windows.includes(gameKey);
      if (!knownHere) throw new Error("Este jogo não está cadastrado no controle compartilhado.");
      if (!current.knownHosts[target] || !current.gameKeys[target].includes(gameKey)) {
        throw new Error(`Este jogo ainda não está cadastrado no ${hostLabel(target)}.`);
      }
      const source = assignedHost(current, gameKey);
      if (!current.knownHosts[source] || !current.gameKeys[source].includes(gameKey)) {
        throw new Error(`O ${hostLabel(source)} ainda não confirmou a configuração local deste jogo.`);
      }
      if (source === target) return current;
      return beginGroupTransition(current, gameKey, target);
    });
  }

  acknowledgeStopped(host: HostKind, transitionId: string): Promise<HostControlRecord> {
    return this.#update((current) => {
      const transition = current.transition;
      if (current.phase === "starting" && transition?.id === transitionId && transition.fromHost === host) return current;
      if (current.phase !== "stopping" || !transition || transition.id !== transitionId || transition.fromHost !== host) {
        throw new Error("A confirmação de parada não corresponde à troca atual.");
      }
      const gameHosts = transition.gameKey
        ? { ...current.gameHosts, [transition.gameKey]: transition.toHost }
        : {};
      return {
        ...current,
        revision: current.revision + 1,
        phase: "starting",
        activeHost: transition.gameKey ? current.activeHost : transition.toHost,
        gameHosts,
      };
    });
  }

  acknowledgeStarted(host: HostKind, transitionId: string): Promise<HostControlRecord> {
    return this.#update((current) => {
      if (current.phase === "active" && current.lastTransitionId === transitionId) {
        if (current.lastTransitionHost === host) return current;
        throw new Error("A confirmação de inicialização não corresponde à troca atual.");
      }
      const transition = current.transition;
      if (current.phase !== "starting" || !transition || transition.id !== transitionId || transition.toHost !== host) {
        throw new Error("A confirmação de inicialização não corresponde à troca atual.");
      }
      if (transition.batchId && current.batch?.id === transition.batchId) {
        return advanceBatch(current, transition);
      }
      return {
        ...current,
        revision: current.revision + 1,
        phase: "active",
        activeHost: transition.gameKey ? current.activeHost : host,
        transition: null,
        lastTransitionId: transitionId,
        lastTransitionHost: host,
        gameHosts: transition.gameKey ? current.gameHosts : {},
        batch: null,
      };
    });
  }

  #update(mutate: (current: HostControlRecord) => HostControlRecord): Promise<HostControlRecord> {
    if (!this.#record) return Promise.reject(new Error("O controle dos computadores ainda não foi carregado."));
    const operation = this.#pending.then(async () => {
      const current = this.snapshot();
      const updated = mutate(current);
      if (JSON.stringify(updated) !== JSON.stringify(current)) {
        await this.#persist(updated);
        this.#record = updated;
      }
      return this.snapshot();
    });
    this.#pending = operation.catch(() => {});
    return operation;
  }

  async #persist(record: HostControlRecord): Promise<void> {
    await mkdir(dirname(this.filePath), { recursive: true });
    const temporaryPath = `${this.filePath}.${randomUUID()}.tmp`;
    await writeFile(temporaryPath, `${JSON.stringify(record, null, 2)}\n`, { mode: 0o600 });
    await rename(temporaryPath, this.filePath);
  }
}

export class UbuntuHostControlCoordinator {
  static readonly WINDOWS_OFFLINE_TIMEOUT_MS = 12_000;
  #lastWindowsPollAt = 0;
  #lastError: string | null = null;
  #localQueue: Promise<unknown> = Promise.resolve();
  #startupRestoreAttempted = false;
  #timer: ReturnType<typeof setInterval> | undefined;

  constructor(
    private readonly store: HostControlFileStore,
    private readonly actions: HostControlActions,
    private readonly now: () => number = Date.now,
    private readonly localGameKeys: () => readonly string[] = () => [],
    private readonly onHuntModesChanged: (modes: HuntModes) => void = () => {},
    private readonly localHuntAccounts: () => HuntAccountPreference[] = () => [],
    private readonly onPokeIdlePassScheduleChanged: (schedule: PokeIdlePassSchedule) => void = () => {},
    private readonly onGrandLineDailyRewardScheduleChanged: (schedule: GrandLineDailyRewardSchedule) => void = () => {},
  ) {}

  async initialize(restoreOnStartup: boolean): Promise<HostControlStatus> {
    await this.store.load();
    await this.store.registerHuntAccounts(this.localHuntAccounts());
    this.onHuntModesChanged(this.store.snapshot().pokeIdleHuntModes ?? {});
    this.onPokeIdlePassScheduleChanged(this.store.snapshot().pokeIdlePassSchedule ?? DEFAULT_POKEIDLE_PASS_SCHEDULE);
    this.onGrandLineDailyRewardScheduleChanged(this.store.snapshot().grandLineDailyRewardSchedule ?? DEFAULT_GRAND_LINE_DAILY_REWARD_SCHEDULE);
    await this.store.reportGameKeys("ubuntu", this.localGameKeys());
    try { await this.#reconcileLocal(restoreOnStartup); } catch { /* Keep the control panel available while failing closed. */ }
    if (!this.#timer) {
      this.#timer = setInterval(() => { void this.synchronize().catch(() => {}); }, 2_000);
      this.#timer.unref?.();
    }
    return this.snapshot();
  }

  stop(): void {
    if (this.#timer) clearInterval(this.#timer);
    this.#timer = undefined;
  }

  snapshot(): HostControlStatus {
    let record: HostControlRecord | null = null;
    try { record = this.store.snapshot(); } catch { /* Initialization is still in progress. */ }
    const gameKeys = record?.gameKeys ?? { ubuntu: [], windows: [] };
    const keys = new Set([...gameKeys.ubuntu, ...gameKeys.windows]);
    const gameHosts = record ? Object.fromEntries([...keys].map((key) => [key, assignedHost(record, key)])) : {};
    return {
      pokeIdleHuntModes: structuredClone(record?.pokeIdleHuntModes ?? {}),
      pokeIdlePassSchedule: structuredClone(record?.pokeIdlePassSchedule ?? DEFAULT_POKEIDLE_PASS_SCHEDULE),
      grandLineDailyRewardSchedule: structuredClone(record?.grandLineDailyRewardSchedule ?? DEFAULT_GRAND_LINE_DAILY_REWARD_SCHEDULE),
      ...(record?.grandLineDailyRewardValidation ? { grandLineDailyRewardValidation: structuredClone(record.grandLineDailyRewardValidation) } : {}),
      connected: record !== null,
      activeHost: record?.activeHost ?? null,
      phase: record?.phase ?? "unknown",
      transition: record?.transition ?? null,
      hosts: {
        ubuntu: true,
        windows: this.#lastWindowsPollAt > 0 && this.now() - this.#lastWindowsPollAt < 12_000,
      },
      error: this.#lastError,
      gameHosts,
      gamePower: structuredClone(record?.gamePower ?? {}),
      gameKeys: { ubuntu: [...gameKeys.ubuntu], windows: [...gameKeys.windows] },
      allGamesOnHost: record ? {
        ubuntu: keys.size > 0 ? [...keys].every((key) => assignedHost(record!, key) === "ubuntu") : record.activeHost === "ubuntu",
        windows: keys.size > 0 ? [...keys].every((key) => assignedHost(record!, key) === "windows") : record.activeHost === "windows",
      } : { ubuntu: false, windows: false },
    };
  }

  canStartSessions(host: HostKind, gameKey?: string): boolean {
    try { return this.store.canStartSessions(host, gameKey); }
    catch { return false; }
  }

  gameHost(gameKey: string): HostKind {
    try { return this.store.gameHost(gameKey); }
    catch { return "ubuntu"; }
  }

  async setPokeIdleAutoHuntMode(key: string, mode: PokeIdleAutoHuntMode): Promise<HostControlStatus> {
    await this.store.setPokeIdleAutoHuntMode(key, mode);
    const status = this.snapshot();
    this.onHuntModesChanged(status.pokeIdleHuntModes ?? {});
    return status;
  }

  async setPokeIdlePassSchedule(schedule: PokeIdlePassSchedule): Promise<HostControlStatus> {
    await this.store.setPokeIdlePassSchedule(schedule);
    const status = this.snapshot();
    this.onPokeIdlePassScheduleChanged(status.pokeIdlePassSchedule ?? DEFAULT_POKEIDLE_PASS_SCHEDULE);
    return status;
  }

  async setGrandLineDailyRewardSchedule(schedule: GrandLineDailyRewardSchedule): Promise<HostControlStatus> {
    await this.store.setGrandLineDailyRewardSchedule(schedule);
    const status = this.snapshot();
    this.onGrandLineDailyRewardScheduleChanged(status.grandLineDailyRewardSchedule ?? DEFAULT_GRAND_LINE_DAILY_REWARD_SCHEDULE);
    return status;
  }

  async reportGrandLineDailyReward(report: GrandLineDailyRewardReport): Promise<HostControlStatus> {
    await this.store.recordGrandLineDailyRewardReport(report);
    return this.snapshot();
  }

  async requestSwitch(target: HostKind): Promise<HostControlStatus> {
    await this.store.requestSwitch(target);
    await this.#completeOfflineWindowsStop();
    await this.#reconcileLocal(false);
    return this.snapshot();
  }

  async setGamePower(gameKey: string, enabled: boolean): Promise<HostControlStatus> {
    await this.store.setGamePower(gameKey, enabled);
    void this.#reconcileLocal(false).catch(() => {});
    return this.snapshot();
  }

  async acknowledgeGamePower(host: HostKind, gameKey: string, id: string): Promise<HostControlStatus> {
    await this.store.acknowledgeGamePower(host, gameKey, id);
    return this.snapshot();
  }

  async requestGameSwitch(gameKey: string, target: HostKind): Promise<HostControlStatus> {
    await this.store.requestGameSwitch(gameKey, target);
    await this.#completeOfflineWindowsStop();
    await this.#reconcileLocal(false);
    return this.snapshot();
  }

  async pollWindows(gameKeys?: readonly string[], huntAccounts?: HuntAccountPreference[]): Promise<HostControlStatus> {
    if (gameKeys) await this.reportWindowsGameKeys(gameKeys);
    if (huntAccounts) {
      await this.store.registerHuntAccounts(huntAccounts);
      this.onHuntModesChanged(this.store.snapshot().pokeIdleHuntModes ?? {});
    }
    return this.snapshot();
  }

  async reportWindowsGameKeys(gameKeys: readonly string[]): Promise<HostControlStatus> {
    this.#lastWindowsPollAt = this.now();
    await this.store.reportGameKeys("windows", gameKeys);
    return this.snapshot();
  }

  async acknowledgeStopped(host: HostKind, transitionId: string): Promise<HostControlStatus> {
    if (host === "windows") this.#lastWindowsPollAt = this.now();
    await this.store.acknowledgeStopped(host, transitionId);
    await this.#reconcileLocal(false);
    return this.snapshot();
  }

  async acknowledgeStarted(host: HostKind, transitionId: string): Promise<HostControlStatus> {
    if (host === "windows") this.#lastWindowsPollAt = this.now();
    await this.store.acknowledgeStarted(host, transitionId);
    this.#lastError = null;
    await this.#reconcileLocal(false);
    return this.snapshot();
  }

  async synchronize(): Promise<HostControlStatus> {
    await this.store.registerHuntAccounts(this.localHuntAccounts());
    this.onHuntModesChanged(this.store.snapshot().pokeIdleHuntModes ?? {});
    await this.store.reportGameKeys("ubuntu", this.localGameKeys());
    await this.#completeOfflineWindowsStop();
    await this.#reconcileLocal(false);
    return this.snapshot();
  }

  async #completeOfflineWindowsStop(): Promise<void> {
    const record = this.store.snapshot();
    if (record.phase !== "stopping" || record.transition?.fromHost !== "windows") return;
    const windowsOnline = this.#lastWindowsPollAt > 0
      && this.now() - this.#lastWindowsPollAt < UbuntuHostControlCoordinator.WINDOWS_OFFLINE_TIMEOUT_MS;
    if (windowsOnline) return;
    await this.store.acknowledgeStopped("windows", record.transition.id);
  }

  async #reconcileLocal(restoreOnStartup: boolean): Promise<void> {
    const operation = this.#localQueue.then(async () => {
      this.#lastError = null;
      let record = this.store.snapshot();
      if (record.phase === "active") {
        for (const [key, command] of Object.entries(record.gamePower ?? {})) {
          if (!command.pending || assignedHost(record, key) !== "ubuntu") continue;
          await applyGamePower(this.actions, key, command.enabled);
          record = await this.store.acknowledgeGamePower("ubuntu", key, command.id);
        }
      }
      if (record.phase === "stopping" && record.transition?.fromHost === "ubuntu") {
        await this.#stopTransitionGame(record.transition.gameKey);
        record = await this.store.acknowledgeStopped("ubuntu", record.transition.id);
      }
      if (record.phase === "starting" && record.transition?.toHost === "ubuntu") {
        await this.#startTransitionGame(record.transition.gameKey);
        await this.store.acknowledgeStarted("ubuntu", record.transition.id);
        this.#startupRestoreAttempted = true;
      } else if (restoreOnStartup && !this.#startupRestoreAttempted
        && record.phase === "active" && this.actions.startAssignedGameSessions) {
        this.#startupRestoreAttempted = true;
        await this.actions.startAssignedGameSessions("ubuntu");
      } else if (restoreOnStartup && !this.#startupRestoreAttempted
        && record.phase === "active" && record.activeHost === "ubuntu") {
        this.#startupRestoreAttempted = true;
        await this.actions.startAllGameSessions();
      }
    });
    this.#localQueue = operation.catch((error) => {
      this.#lastError = error instanceof Error ? error.message : "Não foi possível trocar os jogos de computador.";
    });
    await operation;
  }

  async #stopTransitionGame(gameKey: string | undefined): Promise<void> {
    if (gameKey && this.actions.stopGameGroupSessions) await this.actions.stopGameGroupSessions(gameKey);
    else await this.actions.stopAllGameSessions();
  }

  async #startTransitionGame(gameKey: string | undefined): Promise<void> {
    if (gameKey && this.actions.startGameGroupSessions) await this.actions.startGameGroupSessions(gameKey);
    else await this.actions.startAllGameSessions();
  }
}

async function applyGamePower(actions: HostControlActions, key: string, enabled: boolean): Promise<void> {
  const action = enabled ? actions.startGameGroupSessions : actions.stopGameGroupSessions;
  if (!action) throw new Error("Controle de energia por jogo indisponível.");
  await action.call(actions, key);
}

export interface HostControlTransport {
  setPokeIdleAutoHuntMode?(key: string, mode: PokeIdleAutoHuntMode): Promise<HostControlStatus>;
  setPokeIdlePassSchedule?(schedule: PokeIdlePassSchedule): Promise<HostControlStatus>;
  setGrandLineDailyRewardSchedule?(schedule: GrandLineDailyRewardSchedule): Promise<HostControlStatus>;
  poll(gameKeys?: readonly string[], huntAccounts?: HuntAccountPreference[]): Promise<HostControlStatus>;
  setGamePower?(gameKey: string, enabled: boolean): Promise<HostControlStatus>;
  acknowledgeGamePower?(gameKey: string, id: string): Promise<HostControlStatus>;
  requestSwitch(target: HostKind): Promise<HostControlStatus>;
  requestGameSwitch?(gameKey: string, target: HostKind): Promise<HostControlStatus>;
  acknowledgeStopped(transitionId: string): Promise<HostControlStatus>;
  acknowledgeStarted(transitionId: string): Promise<HostControlStatus>;
}

export class WindowsHostControlAgent {
  #status: HostControlStatus = {
    connected: false,
    activeHost: null,
    phase: "unknown",
    transition: null,
    hosts: { ubuntu: false, windows: true },
    error: "Conectando ao controle privado do Ubuntu…",
    gameHosts: {},
    gameKeys: { ubuntu: [], windows: [] },
    allGamesOnHost: { ubuntu: false, windows: false },
  };
  #timer: ReturnType<typeof setInterval> | undefined;
  #synchronizing: Promise<void> | null = null;
  #startupRestoreAttempted = false;
  #startedTransitionIds = new Set<string>();
  #lastSuccessfulPollAt = 0;

  constructor(
    private readonly transport: HostControlTransport,
    private readonly actions: HostControlActions,
    private readonly restoreOnStartup: boolean,
    private readonly pollIntervalMs = 2_000,
    private readonly now: () => number = Date.now,
    private readonly localGameKeys: () => readonly string[] = () => [],
    private readonly onHuntModesChanged: (modes: HuntModes) => void = () => {},
    private readonly localHuntAccounts: () => HuntAccountPreference[] = () => [],
    private readonly onPokeIdlePassScheduleChanged: (schedule: PokeIdlePassSchedule) => void = () => {},
    private readonly onGrandLineDailyRewardScheduleChanged: (schedule: GrandLineDailyRewardSchedule) => void = () => {},
  ) {}

  snapshot(): HostControlStatus {
    const status = structuredClone(this.#status);
    if (this.now() - this.#lastSuccessfulPollAt >= 3_000) {
      status.connected = false;
      status.error ??= "O controle privado do Ubuntu não respondeu recentemente.";
    }
    return status;
  }

  canStartSessions(gameKey?: string): boolean {
    const status = this.#status;
    if (gameKey && status.gamePower?.[gameKey]?.enabled === false) return false;
    if (!status.connected || this.now() - this.#lastSuccessfulPollAt >= 3_000) return false;
    if (gameKey === undefined) return status.phase === "active" && status.activeHost === "windows";
    if (status.phase === "active") return (status.gameHosts?.[gameKey] ?? status.activeHost) === "windows";
    if (status.phase === "starting" && status.transition?.toHost === "windows") {
      return status.transition.gameKey === undefined || status.transition.gameKey === gameKey;
    }
    return false;
  }

  gameHost(gameKey: string): HostKind {
    return this.#status.gameHosts?.[gameKey] ?? this.#status.activeHost ?? "ubuntu";
  }

  async start(): Promise<void> {
    await this.synchronize();
    if (!this.#timer) {
      this.#timer = setInterval(() => { void this.synchronize(); }, this.pollIntervalMs);
      this.#timer.unref?.();
    }
  }

  stop(): void {
    if (this.#timer) clearInterval(this.#timer);
    this.#timer = undefined;
  }

  async setPokeIdleAutoHuntMode(key: string, mode: PokeIdleAutoHuntMode): Promise<HostControlStatus> {
    if (!this.transport.setPokeIdleAutoHuntMode) throw new Error("O controle compartilhado de Hunt está indisponível.");
    this.#acceptStatus(await this.transport.setPokeIdleAutoHuntMode(key, mode));
    return this.snapshot();
  }

  async setPokeIdlePassSchedule(schedule: PokeIdlePassSchedule): Promise<HostControlStatus> {
    if (!this.transport.setPokeIdlePassSchedule) throw new Error("A configuração compartilhada do Passe está indisponível.");
    this.#acceptStatus(await this.transport.setPokeIdlePassSchedule(schedule));
    return this.snapshot();
  }

  async setGrandLineDailyRewardSchedule(schedule: GrandLineDailyRewardSchedule): Promise<HostControlStatus> {
    if (!this.transport.setGrandLineDailyRewardSchedule) throw new Error("A configuração compartilhada do Grand Line está indisponível.");
    this.#acceptStatus(await this.transport.setGrandLineDailyRewardSchedule(schedule));
    return this.snapshot();
  }

  async requestSwitch(target: HostKind): Promise<HostControlStatus> {
    this.#acceptStatus(await this.transport.requestSwitch(target));
    await this.synchronize();
    return this.snapshot();
  }

  async setGamePower(gameKey: string, enabled: boolean): Promise<HostControlStatus> {
    if (!this.transport.setGamePower) throw new Error("Controle de energia por jogo indisponível.");
    this.#acceptStatus(await this.transport.setGamePower(gameKey, enabled));
    await this.synchronize();
    return this.snapshot();
  }

  async requestGameSwitch(gameKey: string, target: HostKind): Promise<HostControlStatus> {
    if (!this.transport.requestGameSwitch) throw new Error("O controle por jogo não está disponível nesta versão do cliente Ubuntu.");
    this.#acceptStatus(await this.transport.requestGameSwitch(gameKey, target));
    await this.synchronize();
    return this.snapshot();
  }

  synchronize(): Promise<void> {
    if (this.#synchronizing) return this.#synchronizing;
    const operation = this.#synchronize();
    this.#synchronizing = operation.finally(() => { this.#synchronizing = null; });
    return this.#synchronizing;
  }

  async #synchronize(): Promise<void> {
    try {
      let status = await this.transport.poll(this.localGameKeys(), this.localHuntAccounts());
      this.#acceptStatus(status);
      if (status.connected && status.phase === "active") {
        for (const [key, command] of Object.entries(status.gamePower ?? {})) {
          if (!command.pending || status.gameHosts?.[key] !== "windows") continue;
          if (!this.transport.acknowledgeGamePower) throw new Error("Confirmação de energia indisponível.");
          try {
            await applyGamePower(this.actions, key, command.enabled);
            status = await this.transport.acknowledgeGamePower(key, command.id);
            this.#acceptStatus(status);
          } catch (error) {
            this.#status.error = error instanceof Error ? error.message : "Falha na operação de energia.";
            return;
          }
        }
      }
      if (status.connected && status.phase === "stopping" && status.transition?.fromHost === "windows") {
        if (status.transition.gameKey && this.actions.stopGameGroupSessions) {
          await this.actions.stopGameGroupSessions(status.transition.gameKey);
        } else await this.actions.stopAllGameSessions();
        status = await this.transport.acknowledgeStopped(status.transition.id);
        this.#acceptStatus(status);
      }
      if (status.connected && status.phase === "starting" && status.transition?.toHost === "windows") {
        const transitionId = status.transition.id;
        if (!this.#startedTransitionIds.has(transitionId)) {
          if (status.transition.gameKey && this.actions.startGameGroupSessions) {
            await this.actions.startGameGroupSessions(status.transition.gameKey);
          } else await this.actions.startAllGameSessions();
          this.#startedTransitionIds.add(transitionId);
        }
        status = await this.transport.acknowledgeStarted(transitionId);
        this.#startedTransitionIds.delete(transitionId);
        this.#startupRestoreAttempted = true;
        this.#acceptStatus(status);
      } else if (status.connected && status.phase === "active" && !this.#startupRestoreAttempted && this.restoreOnStartup) {
        this.#startupRestoreAttempted = true;
        if (this.actions.startAssignedGameSessions) await this.actions.startAssignedGameSessions("windows");
        else if (status.activeHost === "windows") await this.actions.startAllGameSessions();
      }
    } catch (error) {
      this.#status = {
        ...this.#status,
        connected: false,
        error: error instanceof Error ? error.message : "Não foi possível consultar o Ubuntu.",
      };
    }
  }

  #acceptStatus(status: HostControlStatus): void {
    if (status.connected && validHuntModes(status.pokeIdleHuntModes)) this.onHuntModesChanged(status.pokeIdleHuntModes);
    if (status.connected && isPokeIdlePassSchedule(status.pokeIdlePassSchedule)) {
      this.onPokeIdlePassScheduleChanged(status.pokeIdlePassSchedule);
    }
    if (status.connected && isGrandLineDailyRewardSchedule(status.grandLineDailyRewardSchedule)) {
      this.onGrandLineDailyRewardScheduleChanged(status.grandLineDailyRewardSchedule);
    }
    this.#lastSuccessfulPollAt = this.now();
    this.#status = structuredClone(status);
  }
}

export function isHostKind(value: unknown): value is HostKind {
  return value === "windows" || value === "ubuntu";
}

export function isGameControlKey(value: unknown): value is string {
  return typeof value === "string" && /^g:[a-f0-9]{64}$/.test(value);
}

export function normalizeGameKeys(values: readonly string[]): string[] {
  if (!Array.isArray(values) || values.length > 200 || !values.every(isGameControlKey)) {
    throw new Error("A lista de jogos do computador é inválida.");
  }
  return [...new Set(values)].sort();
}

function beginGroupTransition(
  current: HostControlRecord,
  gameKey: string,
  targetHost: HostKind,
  batchId?: string,
): HostControlRecord {
  const fromHost = assignedHost(current, gameKey);
  const transition: HostControlTransition = {
    id: randomUUID(), fromHost, toHost: targetHost, gameKey,
    ...(batchId ? { batchId } : {}),
  };
  return { ...current, revision: current.revision + 1, phase: "stopping", transition };
}

function advanceBatch(current: HostControlRecord, transition: HostControlTransition): HostControlRecord {
  const batch = current.batch!;
  const nextIndex = batch.index + 1;
  if (nextIndex >= batch.gameKeys.length) {
    return {
      ...current,
      revision: current.revision + 1,
      phase: "active",
      activeHost: batch.targetHost,
      transition: null,
      lastTransitionId: transition.id,
      lastTransitionHost: transition.toHost,
      gameHosts: {},
      batch: null,
    };
  }
  const nextBatch = { ...batch, index: nextIndex };
  const nextKey = nextBatch.gameKeys[nextIndex]!;
  return beginGroupTransition({ ...current, batch: nextBatch }, nextKey, nextBatch.targetHost, nextBatch.id);
}

function assignedHost(record: HostControlRecord, gameKey: string): HostKind {
  const assigned = record.gameHosts[gameKey];
  if (assigned) return assigned;
  const ubuntu = record.gameKeys.ubuntu.includes(gameKey);
  const windows = record.gameKeys.windows.includes(gameKey);
  if (record.knownHosts.ubuntu && record.knownHosts.windows && ubuntu !== windows) return ubuntu ? "ubuntu" : "windows";
  return record.activeHost;
}

function assertHostCanRunAllGames(record: HostControlRecord, target: HostKind, gameKeys: readonly string[]): void {
  if (!record.knownHosts[target]) throw new Error(`Aguarde o Idle Francis no ${hostLabel(target)} conectar para listar os jogos.`);
  const missing = gameKeys.filter((key) => !record.gameKeys[target].includes(key));
  if (missing.length > 0) {
    throw new Error(`${missing.length} jogo(s) não estão cadastrados no ${hostLabel(target)}. Cadastre os mesmos jogos nos dois computadores antes de assumir tudo.`);
  }
}

function hostLabel(host: HostKind): string {
  return host === "windows" ? "Windows" : "Ubuntu";
}

function isLegacyHostControlRecord(value: unknown): value is {
  version: 1; revision: number; phase: HostControlPhase; activeHost: HostKind;
  transition: { id: string; fromHost: HostKind; toHost: HostKind } | null; lastTransitionId: string | null;
} {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Record<string, unknown>;
  if (candidate.version !== 1 || !Number.isInteger(candidate.revision) || !isHostKind(candidate.activeHost)
    || !["active", "stopping", "starting"].includes(String(candidate.phase))) return false;
  if (candidate.lastTransitionId !== null && typeof candidate.lastTransitionId !== "string") return false;
  if (candidate.phase === "active") return candidate.transition === null;
  if (typeof candidate.transition !== "object" || candidate.transition === null) return false;
  const transition = candidate.transition as Record<string, unknown>;
  if (typeof transition.id !== "string" || !transition.id || !isHostKind(transition.fromHost) || !isHostKind(transition.toHost)
    || transition.fromHost === transition.toHost) return false;
  return candidate.phase === "stopping"
    ? candidate.activeHost === transition.fromHost
    : candidate.activeHost === transition.toHost;
}

function migrateRecord(record: Extract<HostControlRecord, { version: 1 }> | {
  version: 1; revision: number; phase: HostControlPhase; activeHost: HostKind;
  transition: { id: string; fromHost: HostKind; toHost: HostKind } | null; lastTransitionId: string | null;
}): HostControlRecord {
  return {
    ...record,
    version: 2,
    lastTransitionHost: record.lastTransitionId ? record.activeHost : null,
    gameHosts: {},
    gameKeys: { ubuntu: [], windows: [] },
    knownHosts: { ubuntu: true, windows: false },
    batch: null,
  };
}

function isHostControlRecord(value: unknown): value is HostControlRecord {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Record<string, unknown>;
  if (candidate.gamePower !== undefined) {
    if (typeof candidate.gamePower !== "object" || candidate.gamePower === null || Array.isArray(candidate.gamePower)) return false;
    for (const [key, value] of Object.entries(candidate.gamePower)) {
      if (!isGameControlKey(key) || typeof value !== "object" || value === null) return false;
      const command = value as Record<string, unknown>;
      if (typeof command.enabled !== "boolean" || typeof command.pending !== "boolean" || typeof command.id !== "string" || !command.id) return false;
    }
  }
  if (candidate.pokeIdleHuntModes !== undefined && !validHuntModes(candidate.pokeIdleHuntModes)) return false;
  if (candidate.pokeIdlePassSchedule !== undefined && !isPokeIdlePassSchedule(candidate.pokeIdlePassSchedule)) return false;
  if (candidate.grandLineDailyRewardSchedule !== undefined && !isGrandLineDailyRewardSchedule(candidate.grandLineDailyRewardSchedule)) return false;
  if (candidate.grandLineDailyRewardValidation !== undefined && !isGrandLineDailyRewardValidation(candidate.grandLineDailyRewardValidation)) return false;
  if (candidate.version !== 2 || !Number.isInteger(candidate.revision) || !isHostKind(candidate.activeHost)
    || !["active", "stopping", "starting"].includes(String(candidate.phase))
    || (candidate.lastTransitionId !== null && typeof candidate.lastTransitionId !== "string")
    || (candidate.lastTransitionHost !== undefined && candidate.lastTransitionHost !== null && !isHostKind(candidate.lastTransitionHost))
    || typeof candidate.gameHosts !== "object" || candidate.gameHosts === null
    || typeof candidate.gameKeys !== "object" || candidate.gameKeys === null
    || typeof candidate.knownHosts !== "object" || candidate.knownHosts === null
    || typeof (candidate.gameKeys as Record<string, unknown>).ubuntu !== "object"
    || !Array.isArray((candidate.gameKeys as Record<string, unknown>).ubuntu)
    || typeof (candidate.gameKeys as Record<string, unknown>).windows !== "object"
    || !Array.isArray((candidate.gameKeys as Record<string, unknown>).windows)) return false;
  const gameKeys = candidate.gameKeys as Record<string, unknown>;
  const knownHosts = candidate.knownHosts as Record<string, unknown>;
  if (typeof knownHosts.ubuntu !== "boolean" || typeof knownHosts.windows !== "boolean") return false;
  try {
    normalizeGameKeys(gameKeys.ubuntu as string[]);
    normalizeGameKeys(gameKeys.windows as string[]);
  } catch { return false; }
  for (const [key, host] of Object.entries(candidate.gameHosts as Record<string, unknown>)) {
    if (!isGameControlKey(key) || !isHostKind(host)) return false;
  }
  const batch = candidate.batch;
  if (batch !== null) {
    if (typeof batch !== "object") return false;
    const item = batch as Record<string, unknown>;
    if (typeof item.id !== "string" || !item.id || !isHostKind(item.targetHost) || !Array.isArray(item.gameKeys)
      || !Number.isInteger(item.index) || (item.index as number) < 0 || (item.index as number) >= item.gameKeys.length) return false;
    try { normalizeGameKeys(item.gameKeys as string[]); } catch { return false; }
  }
  if (candidate.phase === "active") return candidate.transition === null && batch === null;
  if (typeof candidate.transition !== "object" || candidate.transition === null) return false;
  const transition = candidate.transition as Record<string, unknown>;
  if (typeof transition.id !== "string" || !transition.id || !isHostKind(transition.fromHost) || !isHostKind(transition.toHost)
    || transition.fromHost === transition.toHost
    || (transition.gameKey !== undefined && !isGameControlKey(transition.gameKey))
    || (transition.batchId !== undefined && typeof transition.batchId !== "string")) return false;
  if (transition.batchId !== undefined && (batch === null || (batch as Record<string, unknown>).id !== transition.batchId)) return false;
  return true;
}

function cloneRecord(record: HostControlRecord): HostControlRecord {
  return {
    ...record,
    transition: record.transition ? { ...record.transition } : null,
    gameHosts: { ...record.gameHosts },
    gameKeys: { ubuntu: [...record.gameKeys.ubuntu], windows: [...record.gameKeys.windows] },
    knownHosts: { ...record.knownHosts },
    batch: record.batch ? { ...record.batch, gameKeys: [...record.batch.gameKeys] } : null,
  };
}

function isGrandLineDailyRewardReport(value: unknown): value is GrandLineDailyRewardReport {
  if (typeof value !== "object" || value === null) return false;
  const item = value as Record<string, unknown>;
  return typeof item.accountId === "string" && item.accountId.length > 0 && item.accountId.length <= 200
    && typeof item.accountName === "string" && item.accountName.length <= 200
    && Number.isFinite(item.scheduledFor) && Number.isFinite(item.completedAt)
    && typeof item.result === "string" && /^(claimed|already-claimed|failed(?::[a-z0-9-]+)?)$/.test(item.result);
}

function isGrandLineDailyRewardValidation(value: unknown): value is GrandLineDailyRewardValidation {
  if (typeof value !== "object" || value === null) return false;
  const item = value as Record<string, unknown>;
  return Number.isFinite(item.startedAt) && Array.isArray(item.accountIds) && item.accountIds.length <= 200
    && item.accountIds.every((id) => typeof id === "string" && id.length > 0 && id.length <= 200)
    && new Set(item.accountIds).size === item.accountIds.length && Array.isArray(item.reports)
    && item.reports.length <= 2000 && item.reports.every(isGrandLineDailyRewardReport);
}

function sameStrings(left: readonly string[], right: readonly string[]): boolean {
  return left.length === right.length && left.every((value, index) => value === right[index]);
}

function isMissingFile(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "ENOENT";
}
