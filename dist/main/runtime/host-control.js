"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.WindowsHostControlAgent = exports.UbuntuHostControlCoordinator = exports.HostControlFileStore = void 0;
exports.isHostKind = isHostKind;
const node_crypto_1 = require("node:crypto");
const promises_1 = require("node:fs/promises");
const node_path_1 = require("node:path");
class HostControlFileStore {
    filePath;
    #record = null;
    #pending = Promise.resolve();
    constructor(filePath) {
        this.filePath = filePath;
    }
    async load() {
        try {
            const parsed = JSON.parse(await (0, promises_1.readFile)(this.filePath, "utf8"));
            if (!isHostControlRecord(parsed))
                throw new Error("O controle do computador ativo está inválido.");
            this.#record = parsed;
        }
        catch (error) {
            if (!isMissingFile(error))
                throw error;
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
    snapshot() {
        if (!this.#record)
            throw new Error("O controle do computador ativo ainda não foi carregado.");
        return cloneRecord(this.#record);
    }
    canStartSessions(host) {
        const current = this.snapshot();
        return current.phase === "active" && current.activeHost === host;
    }
    requestSwitch(target) {
        return this.#update((current) => {
            if (current.phase !== "active") {
                if (current.transition?.toHost === target)
                    return current;
                throw new Error("Outra troca de computador ainda está em andamento.");
            }
            if (current.activeHost === target)
                return current;
            return {
                version: 1,
                revision: current.revision + 1,
                phase: "stopping",
                activeHost: current.activeHost,
                transition: { id: (0, node_crypto_1.randomUUID)(), fromHost: current.activeHost, toHost: target },
                lastTransitionId: current.lastTransitionId,
            };
        });
    }
    acknowledgeStopped(host, transitionId) {
        return this.#update((current) => {
            const transition = current.transition;
            if (current.phase === "starting" && transition?.id === transitionId && transition.fromHost === host)
                return current;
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
    acknowledgeStarted(host, transitionId) {
        return this.#update((current) => {
            if (current.phase === "active" && current.activeHost === host && current.lastTransitionId === transitionId)
                return current;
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
    #update(mutate) {
        if (!this.#record)
            return Promise.reject(new Error("O controle do computador ativo ainda não foi carregado."));
        const operation = this.#pending.then(async () => {
            const current = this.snapshot();
            const updated = mutate(current);
            if (JSON.stringify(updated) !== JSON.stringify(current)) {
                await this.#persist(updated);
                this.#record = updated;
            }
            return this.snapshot();
        });
        this.#pending = operation.catch(() => { });
        return operation;
    }
    async #persist(record) {
        await (0, promises_1.mkdir)((0, node_path_1.dirname)(this.filePath), { recursive: true });
        const temporaryPath = `${this.filePath}.${(0, node_crypto_1.randomUUID)()}.tmp`;
        await (0, promises_1.writeFile)(temporaryPath, `${JSON.stringify(record, null, 2)}\n`, { mode: 0o600 });
        await (0, promises_1.rename)(temporaryPath, this.filePath);
    }
}
exports.HostControlFileStore = HostControlFileStore;
class UbuntuHostControlCoordinator {
    store;
    actions;
    now;
    #lastWindowsPollAt = 0;
    #lastError = null;
    #localQueue = Promise.resolve();
    #startupRestoreAttempted = false;
    #timer;
    constructor(store, actions, now = Date.now) {
        this.store = store;
        this.actions = actions;
        this.now = now;
    }
    async initialize(restoreOnStartup) {
        await this.store.load();
        try {
            await this.#reconcileLocal(restoreOnStartup);
        }
        catch { /* Fail closed and keep the status panel available. */ }
        if (!this.#timer) {
            this.#timer = setInterval(() => { void this.synchronize().catch(() => { }); }, 2_000);
            this.#timer.unref?.();
        }
        return this.snapshot();
    }
    stop() {
        if (this.#timer)
            clearInterval(this.#timer);
        this.#timer = undefined;
    }
    snapshot() {
        let record = null;
        try {
            record = this.store.snapshot();
        }
        catch { /* Initialization is still in progress. */ }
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
    canStartSessions(host) {
        try {
            return this.store.canStartSessions(host);
        }
        catch {
            return false;
        }
    }
    async requestSwitch(target) {
        await this.store.requestSwitch(target);
        await this.#reconcileLocal(false);
        return this.snapshot();
    }
    async pollWindows() {
        this.#lastWindowsPollAt = this.now();
        return this.snapshot();
    }
    async acknowledgeStopped(host, transitionId) {
        if (host === "windows")
            this.#lastWindowsPollAt = this.now();
        await this.store.acknowledgeStopped(host, transitionId);
        await this.#reconcileLocal(false);
        return this.snapshot();
    }
    async acknowledgeStarted(host, transitionId) {
        if (host === "windows")
            this.#lastWindowsPollAt = this.now();
        await this.store.acknowledgeStarted(host, transitionId);
        this.#lastError = null;
        return this.snapshot();
    }
    async synchronize() {
        await this.#reconcileLocal(false);
        return this.snapshot();
    }
    async #reconcileLocal(restoreOnStartup) {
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
            }
            else if (restoreOnStartup && !this.#startupRestoreAttempted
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
exports.UbuntuHostControlCoordinator = UbuntuHostControlCoordinator;
class WindowsHostControlAgent {
    transport;
    actions;
    restoreOnStartup;
    pollIntervalMs;
    now;
    #status = {
        connected: false,
        activeHost: null,
        phase: "unknown",
        transition: null,
        hosts: { ubuntu: false, windows: true },
        error: "Conectando ao controle privado do Ubuntu…",
    };
    #timer;
    #synchronizing = null;
    #startupRestoreAttempted = false;
    #startedTransitionIds = new Set();
    #lastSuccessfulPollAt = 0;
    constructor(transport, actions, restoreOnStartup, pollIntervalMs = 2_000, now = Date.now) {
        this.transport = transport;
        this.actions = actions;
        this.restoreOnStartup = restoreOnStartup;
        this.pollIntervalMs = pollIntervalMs;
        this.now = now;
    }
    snapshot() {
        const status = structuredClone(this.#status);
        if (this.now() - this.#lastSuccessfulPollAt >= 3_000) {
            status.connected = false;
            status.error ??= "O controle privado do Ubuntu não respondeu recentemente.";
        }
        return status;
    }
    canStartSessions() {
        return this.#status.connected && this.now() - this.#lastSuccessfulPollAt < 3_000
            && this.#status.phase === "active" && this.#status.activeHost === "windows";
    }
    async start() {
        await this.synchronize();
        if (!this.#timer) {
            this.#timer = setInterval(() => { void this.synchronize(); }, this.pollIntervalMs);
            this.#timer.unref?.();
        }
    }
    stop() {
        if (this.#timer)
            clearInterval(this.#timer);
        this.#timer = undefined;
    }
    async requestSwitch(target) {
        this.#acceptStatus(await this.transport.requestSwitch(target));
        await this.synchronize();
        return this.snapshot();
    }
    synchronize() {
        if (this.#synchronizing)
            return this.#synchronizing;
        const operation = this.#synchronize();
        this.#synchronizing = operation.finally(() => { this.#synchronizing = null; });
        return this.#synchronizing;
    }
    async #synchronize() {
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
            }
            else if (status.connected && status.phase === "active" && status.activeHost === "windows"
                && this.restoreOnStartup && !this.#startupRestoreAttempted) {
                this.#startupRestoreAttempted = true;
                await this.actions.startAllGameSessions();
            }
        }
        catch (error) {
            this.#status = {
                ...this.#status,
                connected: false,
                error: error instanceof Error ? error.message : "Não foi possível consultar o Ubuntu.",
            };
        }
    }
    #acceptStatus(status) {
        this.#lastSuccessfulPollAt = this.now();
        this.#status = structuredClone(status);
    }
}
exports.WindowsHostControlAgent = WindowsHostControlAgent;
function isHostKind(value) {
    return value === "windows" || value === "ubuntu";
}
function isHostControlRecord(value) {
    if (typeof value !== "object" || value === null)
        return false;
    const candidate = value;
    if (candidate.version !== 1 || !Number.isInteger(candidate.revision) || !isHostKind(candidate.activeHost)
        || !["active", "stopping", "starting"].includes(String(candidate.phase)))
        return false;
    if (candidate.lastTransitionId !== null && typeof candidate.lastTransitionId !== "string")
        return false;
    if (candidate.phase === "active")
        return candidate.transition === null;
    if (typeof candidate.transition !== "object" || candidate.transition === null)
        return false;
    const transition = candidate.transition;
    if (typeof transition.id !== "string" || !transition.id || !isHostKind(transition.fromHost) || !isHostKind(transition.toHost)
        || transition.fromHost === transition.toHost)
        return false;
    return candidate.phase === "stopping"
        ? candidate.activeHost === transition.fromHost
        : candidate.activeHost === transition.toHost;
}
function cloneRecord(record) {
    return { ...record, transition: record.transition ? { ...record.transition } : null };
}
function isMissingFile(error) {
    return typeof error === "object" && error !== null && "code" in error && error.code === "ENOENT";
}
//# sourceMappingURL=host-control.js.map