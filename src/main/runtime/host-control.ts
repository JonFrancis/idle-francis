import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import type { HostKind } from "./runtime-coordinator.js";

export type HostControlPhase = "active" | "stopping" | "starting";

export interface HostControlTransition {
  id: string;
  fromHost: HostKind;
  toHost: HostKind;
}

export interface HostControlRecord {
  version: 1;
  revision: number;
  phase: HostControlPhase;
  activeHost: HostKind;
  transition: HostControlTransition | null;
  lastTransitionId: string | null;
}

export interface HostControlStatus {
  connected: boolean;
  activeHost: HostKind | null;
  phase: HostControlPhase | "unknown";
  transition: HostControlTransition | null;
  hosts: Record<HostKind, boolean>;
  error: string | null;
}

export interface HostControlActions {
  stopAllGameSessions(): Promise<void>;
  startAllGameSessions(): Promise<void>;
}

export class HostControlFileStore {
  #record: HostControlRecord | null = null;
  #pending: Promise<unknown> = Promise.resolve();

  constructor(private readonly filePath: string) {}

  async load(): Promise<HostControlRecord> {
    try {
      const parsed: unknown = JSON.parse(await readFile(this.filePath, "utf8"));
      if (!isHostControlRecord(parsed)) throw new Error("O controle do computador ativo está inválido.");
      this.#record = parsed;
    } catch (error) {
      if (!isMissingFile(error)) throw error;
      this.#record = {
        version: 1,
        revision: 1,
        phase: "active",
        activeHost: "ubuntu",
        transition: null,
        lastTransitionId: null,
      };
      await this.#persist(this.#record);
    }
    return this.snapshot();
  }

  snapshot(): HostControlRecord {
    if (!this.#record) throw new Error("O controle do computador ativo ainda não foi carregado.");
    return cloneRecord(this.#record);
  }

  canStartSessions(host: HostKind): boolean {
    const current = this.snapshot();
    return current.phase === "active" && current.activeHost === host;
  }

  requestSwitch(target: HostKind): Promise<HostControlRecord> {
    return this.#update((current) => {
      if (current.phase !== "active") {
        if (current.transition?.toHost === target) return current;
        throw new Error("Outra troca de computador ainda está em andamento.");
      }
      if (current.activeHost === target) return current;
      return {
        version: 1,
        revision: current.revision + 1,
        phase: "stopping",
        activeHost: current.activeHost,
        transition: { id: randomUUID(), fromHost: current.activeHost, toHost: target },
        lastTransitionId: current.lastTransitionId,
      };
    });
  }

  acknowledgeStopped(host: HostKind, transitionId: string): Promise<HostControlRecord> {
    return this.#update((current) => {
      const transition = current.transition;
      if (current.phase === "starting" && transition?.id === transitionId && transition.fromHost === host) return current;
      if (current.phase !== "stopping" || !transition || transition.id !== transitionId || transition.fromHost !== host) {
        throw new Error("A confirmação de parada não corresponde à troca atual.");
      }
      return {
        ...current,
        revision: current.revision + 1,
        phase: "starting",
        activeHost: transition.toHost,
      };
    });
  }

  acknowledgeStarted(host: HostKind, transitionId: string): Promise<HostControlRecord> {
    return this.#update((current) => {
      if (current.phase === "active" && current.activeHost === host && current.lastTransitionId === transitionId) return current;
      const transition = current.transition;
      if (current.phase !== "starting" || !transition || transition.id !== transitionId || transition.toHost !== host) {
        throw new Error("A confirmação de inicialização não corresponde à troca atual.");
      }
      return {
        version: 1,
        revision: current.revision + 1,
        phase: "active",
        activeHost: host,
        transition: null,
        lastTransitionId: transitionId,
      };
    });
  }

  #update(mutate: (current: HostControlRecord) => HostControlRecord): Promise<HostControlRecord> {
    if (!this.#record) return Promise.reject(new Error("O controle do computador ativo ainda não foi carregado."));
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
  #lastWindowsPollAt = 0;
  #lastError: string | null = null;
  #localQueue: Promise<unknown> = Promise.resolve();
  #startupRestoreAttempted = false;
  #timer: ReturnType<typeof setInterval> | undefined;

  constructor(
    private readonly store: HostControlFileStore,
    private readonly actions: HostControlActions,
    private readonly now: () => number = Date.now,
  ) {}

  async initialize(restoreOnStartup: boolean): Promise<HostControlStatus> {
    await this.store.load();
    try { await this.#reconcileLocal(restoreOnStartup); } catch { /* Fail closed and keep the status panel available. */ }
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
    return {
      connected: record !== null,
      activeHost: record?.activeHost ?? null,
      phase: record?.phase ?? "unknown",
      transition: record?.transition ?? null,
      hosts: {
        ubuntu: true,
        windows: this.#lastWindowsPollAt > 0 && this.now() - this.#lastWindowsPollAt < 12_000,
      },
      error: this.#lastError,
    };
  }

  canStartSessions(host: HostKind): boolean {
    try { return this.store.canStartSessions(host); }
    catch { return false; }
  }

  async requestSwitch(target: HostKind): Promise<HostControlStatus> {
    await this.store.requestSwitch(target);
    await this.#reconcileLocal(false);
    return this.snapshot();
  }

  async pollWindows(): Promise<HostControlStatus> {
    this.#lastWindowsPollAt = this.now();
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
    return this.snapshot();
  }

  async synchronize(): Promise<HostControlStatus> {
    await this.#reconcileLocal(false);
    return this.snapshot();
  }

  async #reconcileLocal(restoreOnStartup: boolean): Promise<void> {
    const operation = this.#localQueue.then(async () => {
      this.#lastError = null;
      let record = this.store.snapshot();
      if (record.phase === "stopping" && record.transition?.fromHost === "ubuntu") {
        await this.actions.stopAllGameSessions();
        record = await this.store.acknowledgeStopped("ubuntu", record.transition.id);
      }
      if (record.phase === "starting" && record.transition?.toHost === "ubuntu") {
        await this.actions.startAllGameSessions();
        await this.store.acknowledgeStarted("ubuntu", record.transition.id);
        this.#startupRestoreAttempted = true;
      } else if (restoreOnStartup && !this.#startupRestoreAttempted
        && record.phase === "active" && record.activeHost === "ubuntu") {
        this.#startupRestoreAttempted = true;
        await this.actions.startAllGameSessions();
      }
    });
    this.#localQueue = operation.catch((error) => {
      this.#lastError = error instanceof Error ? error.message : "Não foi possível trocar o computador ativo.";
    });
    await operation;
  }
}

export interface HostControlTransport {
  poll(): Promise<HostControlStatus>;
  requestSwitch(target: HostKind): Promise<HostControlStatus>;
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
  ) {}

  snapshot(): HostControlStatus {
    const status = structuredClone(this.#status);
    if (this.now() - this.#lastSuccessfulPollAt >= 3_000) {
      status.connected = false;
      status.error ??= "O controle privado do Ubuntu não respondeu recentemente.";
    }
    return status;
  }

  canStartSessions(): boolean {
    return this.#status.connected && this.now() - this.#lastSuccessfulPollAt < 3_000
      && this.#status.phase === "active" && this.#status.activeHost === "windows";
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

  async requestSwitch(target: HostKind): Promise<HostControlStatus> {
    this.#acceptStatus(await this.transport.requestSwitch(target));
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
      let status = await this.transport.poll();
      this.#acceptStatus(status);
      if (status.connected && status.phase === "stopping" && status.transition?.fromHost === "windows") {
        await this.actions.stopAllGameSessions();
        status = await this.transport.acknowledgeStopped(status.transition.id);
        this.#acceptStatus(status);
      }
      if (status.connected && status.phase === "starting" && status.transition?.toHost === "windows") {
        const transitionId = status.transition.id;
        if (!this.#startedTransitionIds.has(transitionId)) {
          await this.actions.startAllGameSessions();
          this.#startedTransitionIds.add(transitionId);
        }
        status = await this.transport.acknowledgeStarted(transitionId);
        this.#startedTransitionIds.delete(transitionId);
        this.#startupRestoreAttempted = true;
        this.#acceptStatus(status);
      } else if (status.connected && status.phase === "active" && status.activeHost === "windows"
        && this.restoreOnStartup && !this.#startupRestoreAttempted) {
        this.#startupRestoreAttempted = true;
        await this.actions.startAllGameSessions();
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
    this.#lastSuccessfulPollAt = this.now();
    this.#status = structuredClone(status);
  }
}

export function isHostKind(value: unknown): value is HostKind {
  return value === "windows" || value === "ubuntu";
}

function isHostControlRecord(value: unknown): value is HostControlRecord {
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

function cloneRecord(record: HostControlRecord): HostControlRecord {
  return { ...record, transition: record.transition ? { ...record.transition } : null };
}

function isMissingFile(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "ENOENT";
}
