"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.WindowsHostControlAgent = exports.UbuntuHostControlCoordinator = exports.HostControlFileStore = void 0;
exports.validHuntAccounts = validHuntAccounts;
exports.validHuntModes = validHuntModes;
exports.isHostKind = isHostKind;
exports.isGameControlKey = isGameControlKey;
exports.normalizeGameKeys = normalizeGameKeys;
const node_crypto_1 = require("node:crypto");
const promises_1 = require("node:fs/promises");
const node_path_1 = require("node:path");
const game_library_js_1 = require("../games/game-library.js");
const pokeidle_hunt_sync_js_1 = require("../games/pokeidle-hunt-sync.js");
function validHuntAccounts(value) {
    return Array.isArray(value) && value.length <= 200 && value.every((item) => typeof item === "object" && item !== null && (0, pokeidle_hunt_sync_js_1.isHuntAccountKey)(item.key) && (0, game_library_js_1.isPokeIdleAutoHuntMode)(item.mode))
        && new Set(value.map((item) => item.key)).size === value.length;
}
function validHuntModes(value) {
    return typeof value === "object" && value !== null && !Array.isArray(value)
        && Object.entries(value).every(([key, mode]) => (0, pokeidle_hunt_sync_js_1.isHuntAccountKey)(key) && (0, game_library_js_1.isPokeIdleAutoHuntMode)(mode));
}
class HostControlFileStore {
    filePath;
    #record = null;
    #pending = Promise.resolve();
    constructor(filePath) {
        this.filePath = filePath;
    }
    async load() {
        let migrated = false;
        try {
            const parsed = JSON.parse(await (0, promises_1.readFile)(this.filePath, "utf8"));
            if (isLegacyHostControlRecord(parsed)) {
                this.#record = migrateRecord(parsed);
                migrated = true;
            }
            else if (isHostControlRecord(parsed)) {
                this.#record = parsed.lastTransitionHost === undefined
                    ? { ...parsed, lastTransitionHost: parsed.lastTransitionId ? parsed.activeHost : null }
                    : parsed;
                migrated = parsed.lastTransitionHost === undefined;
            }
            else
                throw new Error("O controle dos computadores está inválido.");
            // Discard the obsolete global preference while retaining per-account criteria.
            if ("pokeIdleAutoHuntMode" in this.#record) {
                delete this.#record.pokeIdleAutoHuntMode;
                migrated = true;
            }
        }
        catch (error) {
            if (!isMissingFile(error))
                throw error;
            this.#record = {
                version: 2,
                revision: 1,
                phase: "active",
                activeHost: "ubuntu",
                transition: null,
                lastTransitionId: null,
                lastTransitionHost: null,
                gameHosts: {},
                gameKeys: { ubuntu: [], windows: [] },
                knownHosts: { ubuntu: true, windows: false },
                batch: null,
            };
            migrated = true;
        }
        if (migrated)
            await this.#persist(this.#record);
        return this.snapshot();
    }
    snapshot() {
        if (!this.#record)
            throw new Error("O controle dos computadores ainda não foi carregado.");
        return cloneRecord(this.#record);
    }
    gameHost(gameKey) {
        return assignedHost(this.snapshot(), gameKey);
    }
    gameHostAssignments() {
        const record = this.snapshot();
        const keys = new Set([...record.gameKeys.ubuntu, ...record.gameKeys.windows]);
        return Object.fromEntries([...keys].map((key) => [key, assignedHost(record, key)]));
    }
    canStartSessions(host, gameKey) {
        const current = this.snapshot();
        if (gameKey && current.gamePower?.[gameKey]?.enabled === false)
            return false;
        if (gameKey === undefined)
            return current.phase === "active" && current.activeHost === host;
        if (current.phase === "active")
            return assignedHost(current, gameKey) === host;
        if (current.phase === "starting" && current.transition?.toHost === host) {
            return current.transition.gameKey === undefined || current.transition.gameKey === gameKey;
        }
        return false;
    }
    registerHuntAccounts(accounts) {
        if (!validHuntAccounts(accounts))
            return Promise.reject(new Error("Contas de Hunt inválidas."));
        return this.#update((current) => {
            const modes = { ...current.pokeIdleHuntModes };
            for (const { key, mode } of accounts)
                modes[key] ??= mode;
            if (current.pokeIdleHuntModes && Object.keys(modes).length === Object.keys(current.pokeIdleHuntModes).length)
                return current;
            return { ...current, pokeIdleHuntModes: modes, revision: current.revision + 1 };
        });
    }
    setPokeIdleAutoHuntMode(key, mode) {
        if (!(0, pokeidle_hunt_sync_js_1.isHuntAccountKey)(key) || !(0, game_library_js_1.isPokeIdleAutoHuntMode)(mode))
            return Promise.reject(new Error("Critério de Hunt inválido."));
        return this.#update((current) => {
            if (!current.pokeIdleHuntModes?.[key])
                throw new Error("Conta de Hunt ainda não sincronizada.");
            return current.pokeIdleHuntModes[key] === mode ? current : {
                ...current, pokeIdleHuntModes: { ...current.pokeIdleHuntModes, [key]: mode }, revision: current.revision + 1,
            };
        });
    }
    reportGameKeys(host, gameKeys) {
        const normalized = normalizeGameKeys(gameKeys);
        return this.#update((current) => {
            if (current.knownHosts[host] && sameStrings(current.gameKeys[host], normalized))
                return current;
            return {
                ...current,
                revision: current.revision + 1,
                gameKeys: { ...current.gameKeys, [host]: normalized },
                knownHosts: { ...current.knownHosts, [host]: true },
            };
        });
    }
    setGamePower(gameKey, enabled) {
        if (!isGameControlKey(gameKey) || typeof enabled !== "boolean")
            return Promise.reject(new Error("Jogo ou estado inválido."));
        return this.#update((current) => {
            if (current.phase !== "active")
                throw new Error("Aguarde a troca de computador.");
            if (!current.gameKeys.ubuntu.includes(gameKey) && !current.gameKeys.windows.includes(gameKey)) {
                throw new Error("Este jogo não está cadastrado no controle compartilhado.");
            }
            const previous = current.gamePower?.[gameKey];
            if ((previous?.enabled ?? true) === enabled)
                return current;
            return { ...current, revision: current.revision + 1,
                gamePower: { ...current.gamePower, [gameKey]: { enabled, id: (0, node_crypto_1.randomUUID)(), pending: true } } };
        });
    }
    acknowledgeGamePower(host, gameKey, id) {
        return this.#update((current) => {
            const command = current.gamePower?.[gameKey];
            if (!command || command.id !== id || assignedHost(current, gameKey) !== host) {
                throw new Error("A confirmação de energia não corresponde ao jogo.");
            }
            if (!command.pending)
                return current;
            return { ...current, revision: current.revision + 1,
                gamePower: { ...current.gamePower, [gameKey]: { ...command, pending: false } } };
        });
    }
    requestSwitch(target) {
        return this.#update((current) => {
            if (Object.values(current.gamePower ?? {}).some((command) => command.pending))
                throw new Error("Aguarde a operação de energia dos jogos.");
            if (current.phase !== "active") {
                const legacyGlobalSwitch = !current.batch
                    && current.transition?.gameKey === undefined
                    && current.transition?.toHost === target;
                if (current.batch?.targetHost === target || legacyGlobalSwitch)
                    return current;
                throw new Error("Uma troca de jogos ainda está em andamento.");
            }
            const keys = [...new Set([...current.gameKeys.ubuntu, ...current.gameKeys.windows])].sort();
            if (keys.length === 0) {
                if (current.activeHost === target && Object.keys(current.gameHosts).length === 0)
                    return current;
                return {
                    ...current,
                    revision: current.revision + 1,
                    phase: "stopping",
                    transition: { id: (0, node_crypto_1.randomUUID)(), fromHost: current.activeHost, toHost: target },
                    gameHosts: {},
                    batch: null,
                };
            }
            assertHostCanRunAllGames(current, target, keys);
            const moving = keys.filter((key) => assignedHost(current, key) !== target);
            if (moving.length === 0) {
                return { ...current, revision: current.revision + 1, activeHost: target, gameHosts: {}, batch: null };
            }
            const batch = { id: (0, node_crypto_1.randomUUID)(), targetHost: target, gameKeys: moving, index: 0 };
            return beginGroupTransition({ ...current, batch }, moving[0], target, batch.id);
        });
    }
    requestGameSwitch(gameKey, target) {
        if (!isGameControlKey(gameKey))
            return Promise.reject(new Error("Jogo inválido."));
        return this.#update((current) => {
            if (current.phase !== "active")
                throw new Error("Aguarde a troca de jogos em andamento.");
            if (Object.values(current.gamePower ?? {}).some((command) => command.pending))
                throw new Error("Aguarde a operação de energia dos jogos.");
            const knownHere = current.gameKeys.ubuntu.includes(gameKey) || current.gameKeys.windows.includes(gameKey);
            if (!knownHere)
                throw new Error("Este jogo não está cadastrado no controle compartilhado.");
            if (!current.knownHosts[target] || !current.gameKeys[target].includes(gameKey)) {
                throw new Error(`Este jogo ainda não está cadastrado no ${hostLabel(target)}.`);
            }
            const source = assignedHost(current, gameKey);
            if (!current.knownHosts[source] || !current.gameKeys[source].includes(gameKey)) {
                throw new Error(`O ${hostLabel(source)} ainda não confirmou a configuração local deste jogo.`);
            }
            if (source === target)
                return current;
            return beginGroupTransition(current, gameKey, target);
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
    acknowledgeStarted(host, transitionId) {
        return this.#update((current) => {
            if (current.phase === "active" && current.lastTransitionId === transitionId) {
                if (current.lastTransitionHost === host)
                    return current;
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
    #update(mutate) {
        if (!this.#record)
            return Promise.reject(new Error("O controle dos computadores ainda não foi carregado."));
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
    localGameKeys;
    onHuntModesChanged;
    localHuntAccounts;
    #lastWindowsPollAt = 0;
    #lastError = null;
    #localQueue = Promise.resolve();
    #startupRestoreAttempted = false;
    #timer;
    constructor(store, actions, now = Date.now, localGameKeys = () => [], onHuntModesChanged = () => { }, localHuntAccounts = () => []) {
        this.store = store;
        this.actions = actions;
        this.now = now;
        this.localGameKeys = localGameKeys;
        this.onHuntModesChanged = onHuntModesChanged;
        this.localHuntAccounts = localHuntAccounts;
    }
    async initialize(restoreOnStartup) {
        await this.store.load();
        await this.store.registerHuntAccounts(this.localHuntAccounts());
        this.onHuntModesChanged(this.store.snapshot().pokeIdleHuntModes ?? {});
        await this.store.reportGameKeys("ubuntu", this.localGameKeys());
        try {
            await this.#reconcileLocal(restoreOnStartup);
        }
        catch { /* Keep the control panel available while failing closed. */ }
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
        const gameKeys = record?.gameKeys ?? { ubuntu: [], windows: [] };
        const keys = new Set([...gameKeys.ubuntu, ...gameKeys.windows]);
        const gameHosts = record ? Object.fromEntries([...keys].map((key) => [key, assignedHost(record, key)])) : {};
        return {
            pokeIdleHuntModes: structuredClone(record?.pokeIdleHuntModes ?? {}),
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
                ubuntu: keys.size > 0 ? [...keys].every((key) => assignedHost(record, key) === "ubuntu") : record.activeHost === "ubuntu",
                windows: keys.size > 0 ? [...keys].every((key) => assignedHost(record, key) === "windows") : record.activeHost === "windows",
            } : { ubuntu: false, windows: false },
        };
    }
    canStartSessions(host, gameKey) {
        try {
            return this.store.canStartSessions(host, gameKey);
        }
        catch {
            return false;
        }
    }
    gameHost(gameKey) {
        try {
            return this.store.gameHost(gameKey);
        }
        catch {
            return "ubuntu";
        }
    }
    async setPokeIdleAutoHuntMode(key, mode) {
        await this.store.setPokeIdleAutoHuntMode(key, mode);
        const status = this.snapshot();
        this.onHuntModesChanged(status.pokeIdleHuntModes ?? {});
        return status;
    }
    async requestSwitch(target) {
        await this.store.requestSwitch(target);
        await this.#reconcileLocal(false);
        return this.snapshot();
    }
    async setGamePower(gameKey, enabled) {
        await this.store.setGamePower(gameKey, enabled);
        void this.#reconcileLocal(false).catch(() => { });
        return this.snapshot();
    }
    async acknowledgeGamePower(host, gameKey, id) {
        await this.store.acknowledgeGamePower(host, gameKey, id);
        return this.snapshot();
    }
    async requestGameSwitch(gameKey, target) {
        await this.store.requestGameSwitch(gameKey, target);
        await this.#reconcileLocal(false);
        return this.snapshot();
    }
    async pollWindows(gameKeys, huntAccounts) {
        if (gameKeys)
            await this.reportWindowsGameKeys(gameKeys);
        if (huntAccounts) {
            await this.store.registerHuntAccounts(huntAccounts);
            this.onHuntModesChanged(this.store.snapshot().pokeIdleHuntModes ?? {});
        }
        return this.snapshot();
    }
    async reportWindowsGameKeys(gameKeys) {
        this.#lastWindowsPollAt = this.now();
        await this.store.reportGameKeys("windows", gameKeys);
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
        await this.#reconcileLocal(false);
        return this.snapshot();
    }
    async synchronize() {
        await this.store.registerHuntAccounts(this.localHuntAccounts());
        this.onHuntModesChanged(this.store.snapshot().pokeIdleHuntModes ?? {});
        await this.store.reportGameKeys("ubuntu", this.localGameKeys());
        await this.#reconcileLocal(false);
        return this.snapshot();
    }
    async #reconcileLocal(restoreOnStartup) {
        const operation = this.#localQueue.then(async () => {
            this.#lastError = null;
            let record = this.store.snapshot();
            if (record.phase === "active") {
                for (const [key, command] of Object.entries(record.gamePower ?? {})) {
                    if (!command.pending || assignedHost(record, key) !== "ubuntu")
                        continue;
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
            }
            else if (restoreOnStartup && !this.#startupRestoreAttempted
                && record.phase === "active" && this.actions.startAssignedGameSessions) {
                this.#startupRestoreAttempted = true;
                await this.actions.startAssignedGameSessions("ubuntu");
            }
            else if (restoreOnStartup && !this.#startupRestoreAttempted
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
    async #stopTransitionGame(gameKey) {
        if (gameKey && this.actions.stopGameGroupSessions)
            await this.actions.stopGameGroupSessions(gameKey);
        else
            await this.actions.stopAllGameSessions();
    }
    async #startTransitionGame(gameKey) {
        if (gameKey && this.actions.startGameGroupSessions)
            await this.actions.startGameGroupSessions(gameKey);
        else
            await this.actions.startAllGameSessions();
    }
}
exports.UbuntuHostControlCoordinator = UbuntuHostControlCoordinator;
async function applyGamePower(actions, key, enabled) {
    const action = enabled ? actions.startGameGroupSessions : actions.stopGameGroupSessions;
    if (!action)
        throw new Error("Controle de energia por jogo indisponível.");
    await action.call(actions, key);
}
class WindowsHostControlAgent {
    transport;
    actions;
    restoreOnStartup;
    pollIntervalMs;
    now;
    localGameKeys;
    onHuntModesChanged;
    localHuntAccounts;
    #status = {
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
    #timer;
    #synchronizing = null;
    #startupRestoreAttempted = false;
    #startedTransitionIds = new Set();
    #lastSuccessfulPollAt = 0;
    constructor(transport, actions, restoreOnStartup, pollIntervalMs = 2_000, now = Date.now, localGameKeys = () => [], onHuntModesChanged = () => { }, localHuntAccounts = () => []) {
        this.transport = transport;
        this.actions = actions;
        this.restoreOnStartup = restoreOnStartup;
        this.pollIntervalMs = pollIntervalMs;
        this.now = now;
        this.localGameKeys = localGameKeys;
        this.onHuntModesChanged = onHuntModesChanged;
        this.localHuntAccounts = localHuntAccounts;
    }
    snapshot() {
        const status = structuredClone(this.#status);
        if (this.now() - this.#lastSuccessfulPollAt >= 3_000) {
            status.connected = false;
            status.error ??= "O controle privado do Ubuntu não respondeu recentemente.";
        }
        return status;
    }
    canStartSessions(gameKey) {
        const status = this.#status;
        if (gameKey && status.gamePower?.[gameKey]?.enabled === false)
            return false;
        if (!status.connected || this.now() - this.#lastSuccessfulPollAt >= 3_000)
            return false;
        if (gameKey === undefined)
            return status.phase === "active" && status.activeHost === "windows";
        if (status.phase === "active")
            return (status.gameHosts?.[gameKey] ?? status.activeHost) === "windows";
        if (status.phase === "starting" && status.transition?.toHost === "windows") {
            return status.transition.gameKey === undefined || status.transition.gameKey === gameKey;
        }
        return false;
    }
    gameHost(gameKey) {
        return this.#status.gameHosts?.[gameKey] ?? this.#status.activeHost ?? "ubuntu";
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
    async setPokeIdleAutoHuntMode(key, mode) {
        if (!this.transport.setPokeIdleAutoHuntMode)
            throw new Error("O controle compartilhado de Hunt está indisponível.");
        this.#acceptStatus(await this.transport.setPokeIdleAutoHuntMode(key, mode));
        return this.snapshot();
    }
    async requestSwitch(target) {
        this.#acceptStatus(await this.transport.requestSwitch(target));
        await this.synchronize();
        return this.snapshot();
    }
    async setGamePower(gameKey, enabled) {
        if (!this.transport.setGamePower)
            throw new Error("Controle de energia por jogo indisponível.");
        this.#acceptStatus(await this.transport.setGamePower(gameKey, enabled));
        await this.synchronize();
        return this.snapshot();
    }
    async requestGameSwitch(gameKey, target) {
        if (!this.transport.requestGameSwitch)
            throw new Error("O controle por jogo não está disponível nesta versão do cliente Ubuntu.");
        this.#acceptStatus(await this.transport.requestGameSwitch(gameKey, target));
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
            let status = await this.transport.poll(this.localGameKeys(), this.localHuntAccounts());
            this.#acceptStatus(status);
            if (status.connected && status.phase === "active") {
                for (const [key, command] of Object.entries(status.gamePower ?? {})) {
                    if (!command.pending || status.gameHosts?.[key] !== "windows")
                        continue;
                    if (!this.transport.acknowledgeGamePower)
                        throw new Error("Confirmação de energia indisponível.");
                    try {
                        await applyGamePower(this.actions, key, command.enabled);
                        status = await this.transport.acknowledgeGamePower(key, command.id);
                        this.#acceptStatus(status);
                    }
                    catch (error) {
                        this.#status.error = error instanceof Error ? error.message : "Falha na operação de energia.";
                        return;
                    }
                }
            }
            if (status.connected && status.phase === "stopping" && status.transition?.fromHost === "windows") {
                if (status.transition.gameKey && this.actions.stopGameGroupSessions) {
                    await this.actions.stopGameGroupSessions(status.transition.gameKey);
                }
                else
                    await this.actions.stopAllGameSessions();
                status = await this.transport.acknowledgeStopped(status.transition.id);
                this.#acceptStatus(status);
            }
            if (status.connected && status.phase === "starting" && status.transition?.toHost === "windows") {
                const transitionId = status.transition.id;
                if (!this.#startedTransitionIds.has(transitionId)) {
                    if (status.transition.gameKey && this.actions.startGameGroupSessions) {
                        await this.actions.startGameGroupSessions(status.transition.gameKey);
                    }
                    else
                        await this.actions.startAllGameSessions();
                    this.#startedTransitionIds.add(transitionId);
                }
                status = await this.transport.acknowledgeStarted(transitionId);
                this.#startedTransitionIds.delete(transitionId);
                this.#startupRestoreAttempted = true;
                this.#acceptStatus(status);
            }
            else if (status.connected && status.phase === "active" && !this.#startupRestoreAttempted && this.restoreOnStartup) {
                this.#startupRestoreAttempted = true;
                if (this.actions.startAssignedGameSessions)
                    await this.actions.startAssignedGameSessions("windows");
                else if (status.activeHost === "windows")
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
        if (status.connected && validHuntModes(status.pokeIdleHuntModes))
            this.onHuntModesChanged(status.pokeIdleHuntModes);
        this.#lastSuccessfulPollAt = this.now();
        this.#status = structuredClone(status);
    }
}
exports.WindowsHostControlAgent = WindowsHostControlAgent;
function isHostKind(value) {
    return value === "windows" || value === "ubuntu";
}
function isGameControlKey(value) {
    return typeof value === "string" && /^g:[a-f0-9]{64}$/.test(value);
}
function normalizeGameKeys(values) {
    if (!Array.isArray(values) || values.length > 200 || !values.every(isGameControlKey)) {
        throw new Error("A lista de jogos do computador é inválida.");
    }
    return [...new Set(values)].sort();
}
function beginGroupTransition(current, gameKey, targetHost, batchId) {
    const fromHost = assignedHost(current, gameKey);
    const transition = {
        id: (0, node_crypto_1.randomUUID)(), fromHost, toHost: targetHost, gameKey,
        ...(batchId ? { batchId } : {}),
    };
    return { ...current, revision: current.revision + 1, phase: "stopping", transition };
}
function advanceBatch(current, transition) {
    const batch = current.batch;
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
    const nextKey = nextBatch.gameKeys[nextIndex];
    return beginGroupTransition({ ...current, batch: nextBatch }, nextKey, nextBatch.targetHost, nextBatch.id);
}
function assignedHost(record, gameKey) {
    const assigned = record.gameHosts[gameKey];
    if (assigned)
        return assigned;
    const ubuntu = record.gameKeys.ubuntu.includes(gameKey);
    const windows = record.gameKeys.windows.includes(gameKey);
    if (record.knownHosts.ubuntu && record.knownHosts.windows && ubuntu !== windows)
        return ubuntu ? "ubuntu" : "windows";
    return record.activeHost;
}
function assertHostCanRunAllGames(record, target, gameKeys) {
    if (!record.knownHosts[target])
        throw new Error(`Aguarde o Idle Francis no ${hostLabel(target)} conectar para listar os jogos.`);
    const missing = gameKeys.filter((key) => !record.gameKeys[target].includes(key));
    if (missing.length > 0) {
        throw new Error(`${missing.length} jogo(s) não estão cadastrados no ${hostLabel(target)}. Cadastre os mesmos jogos nos dois computadores antes de assumir tudo.`);
    }
}
function hostLabel(host) {
    return host === "windows" ? "Windows" : "Ubuntu";
}
function isLegacyHostControlRecord(value) {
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
function migrateRecord(record) {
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
function isHostControlRecord(value) {
    if (typeof value !== "object" || value === null)
        return false;
    const candidate = value;
    if (candidate.gamePower !== undefined) {
        if (typeof candidate.gamePower !== "object" || candidate.gamePower === null || Array.isArray(candidate.gamePower))
            return false;
        for (const [key, value] of Object.entries(candidate.gamePower)) {
            if (!isGameControlKey(key) || typeof value !== "object" || value === null)
                return false;
            const command = value;
            if (typeof command.enabled !== "boolean" || typeof command.pending !== "boolean" || typeof command.id !== "string" || !command.id)
                return false;
        }
    }
    if (candidate.pokeIdleHuntModes !== undefined && !validHuntModes(candidate.pokeIdleHuntModes))
        return false;
    if (candidate.version !== 2 || !Number.isInteger(candidate.revision) || !isHostKind(candidate.activeHost)
        || !["active", "stopping", "starting"].includes(String(candidate.phase))
        || (candidate.lastTransitionId !== null && typeof candidate.lastTransitionId !== "string")
        || (candidate.lastTransitionHost !== undefined && candidate.lastTransitionHost !== null && !isHostKind(candidate.lastTransitionHost))
        || typeof candidate.gameHosts !== "object" || candidate.gameHosts === null
        || typeof candidate.gameKeys !== "object" || candidate.gameKeys === null
        || typeof candidate.knownHosts !== "object" || candidate.knownHosts === null
        || typeof candidate.gameKeys.ubuntu !== "object"
        || !Array.isArray(candidate.gameKeys.ubuntu)
        || typeof candidate.gameKeys.windows !== "object"
        || !Array.isArray(candidate.gameKeys.windows))
        return false;
    const gameKeys = candidate.gameKeys;
    const knownHosts = candidate.knownHosts;
    if (typeof knownHosts.ubuntu !== "boolean" || typeof knownHosts.windows !== "boolean")
        return false;
    try {
        normalizeGameKeys(gameKeys.ubuntu);
        normalizeGameKeys(gameKeys.windows);
    }
    catch {
        return false;
    }
    for (const [key, host] of Object.entries(candidate.gameHosts)) {
        if (!isGameControlKey(key) || !isHostKind(host))
            return false;
    }
    const batch = candidate.batch;
    if (batch !== null) {
        if (typeof batch !== "object")
            return false;
        const item = batch;
        if (typeof item.id !== "string" || !item.id || !isHostKind(item.targetHost) || !Array.isArray(item.gameKeys)
            || !Number.isInteger(item.index) || item.index < 0 || item.index >= item.gameKeys.length)
            return false;
        try {
            normalizeGameKeys(item.gameKeys);
        }
        catch {
            return false;
        }
    }
    if (candidate.phase === "active")
        return candidate.transition === null && batch === null;
    if (typeof candidate.transition !== "object" || candidate.transition === null)
        return false;
    const transition = candidate.transition;
    if (typeof transition.id !== "string" || !transition.id || !isHostKind(transition.fromHost) || !isHostKind(transition.toHost)
        || transition.fromHost === transition.toHost
        || (transition.gameKey !== undefined && !isGameControlKey(transition.gameKey))
        || (transition.batchId !== undefined && typeof transition.batchId !== "string"))
        return false;
    if (transition.batchId !== undefined && (batch === null || batch.id !== transition.batchId))
        return false;
    return true;
}
function cloneRecord(record) {
    return {
        ...record,
        transition: record.transition ? { ...record.transition } : null,
        gameHosts: { ...record.gameHosts },
        gameKeys: { ubuntu: [...record.gameKeys.ubuntu], windows: [...record.gameKeys.windows] },
        knownHosts: { ...record.knownHosts },
        batch: record.batch ? { ...record.batch, gameKeys: [...record.batch.gameKeys] } : null,
    };
}
function sameStrings(left, right) {
    return left.length === right.length && left.every((value, index) => value === right[index]);
}
function isMissingFile(error) {
    return typeof error === "object" && error !== null && "code" in error && error.code === "ENOENT";
}
//# sourceMappingURL=host-control.js.map