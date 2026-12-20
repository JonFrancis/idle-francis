"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.GameSessionManager = void 0;
exports.partitionForAccount = partitionForAccount;
const pokeidle_summary_js_1 = require("./pokeidle-summary.js");
const grand_line_summary_js_1 = require("./grand-line-summary.js");
const valor_idle_summary_js_1 = require("./valor-idle-summary.js");
const integrations_js_1 = require("./integrations.js");
class GameSessionManager {
    factory;
    onSessionClosed;
    #windows = new Map();
    #focusedByGroup = new Map();
    #backgroundModes = new Map();
    #pokeIdleSummaries = new Map();
    #grandLineSummaries = new Map();
    #valorIdleSummaries = new Map();
    #valorIdleStatuses = new Map();
    #summaryObservedAt = new Map();
    #selectedGroupId = null;
    #huntCheckAccounts = new Set();
    #pokeIdleHuntModes = new Map();
    #globalEconomy = true;
    #backgrounded = false;
    #occluded = false;
    #disposed = false;
    constructor(factory, onSessionClosed = () => { }) {
        this.factory = factory;
        this.onSessionClosed = onSessionClosed;
    }
    start(groupId, account, url) {
        if (this.#disposed)
            throw new Error("O aplicativo está sendo encerrado.");
        const existing = this.#windows.get(account.id);
        if (existing) {
            if (existing.isPokeIdle)
                existing.handle.setPokeIdleAutoHuntMode?.(this.#pokeIdleHuntModes.get(account.id) ?? account.autoHuntMode ?? "xp");
            existing.handle.setGrandLineAutoEnter?.(account.autoGrandLineEnter === true);
            this.#focusedByGroup.set(groupId, account.id);
            this.#selectedGroupId = groupId;
            this.#applyVisibility();
            existing.handle.focus();
            return { accountId: account.id, groupId, status: "running" };
        }
        this.#valorIdleStatuses.delete(account.id);
        let window;
        window = this.factory.create({
            accountId: account.id,
            groupId,
            partition: partitionForAccount(account.id),
            url,
            onClosed: () => {
                if (this.#windows.get(account.id)?.handle !== window)
                    return;
                this.#windows.delete(account.id);
                this.#backgroundModes.delete(account.id);
                this.#pokeIdleSummaries.delete(account.id);
                this.#grandLineSummaries.delete(account.id);
                this.#valorIdleSummaries.delete(account.id);
                this.#valorIdleStatuses.delete(account.id);
                this.#summaryObservedAt.delete(account.id);
                this.onSessionClosed(account.id);
                if (this.#focusedByGroup.get(groupId) === account.id) {
                    this.#focusedByGroup.delete(groupId);
                    const fallback = [...this.#windows].find(([, entry]) => entry.groupId === groupId)?.[0];
                    if (fallback)
                        this.#focusedByGroup.set(groupId, fallback);
                }
                if (this.#selectedGroupId === groupId)
                    this.#applyVisibility();
            },
        });
        const integrationId = (0, integrations_js_1.getGameIntegration)(url)?.id;
        this.#windows.set(account.id, {
            groupId,
            isPokeIdle: integrationId === "pokeidle",
            isGrandLine: integrationId === "grand-line-idleverse",
            isValorIdle: integrationId === "valor-idle",
            handle: window,
        });
        if (integrationId === "pokeidle")
            window.setPokeIdleAutoHuntMode?.(this.#pokeIdleHuntModes.get(account.id) ?? account.autoHuntMode ?? "xp");
        if (integrationId === "grand-line-idleverse")
            window.setGrandLineAutoEnter?.(account.autoGrandLineEnter === true);
        const defaultBackgroundMode = integrationId === "grand-line-idleverse"
            ? "light"
            : account.backgroundMode ?? "ultra";
        this.#backgroundModes.set(account.id, defaultBackgroundMode);
        if (!this.#huntCheckAccounts.has(account.id)) {
            this.#focusedByGroup.set(groupId, account.id);
            this.#selectedGroupId = groupId;
        }
        this.#applyVisibility();
        if (!this.#huntCheckAccounts.has(account.id))
            window.focus();
        return { accountId: account.id, groupId, status: "running" };
    }
    async stop(accountId) {
        const entry = this.#windows.get(accountId);
        this.#windows.delete(accountId);
        this.#backgroundModes.delete(accountId);
        this.#pokeIdleSummaries.delete(accountId);
        this.#grandLineSummaries.delete(accountId);
        this.#valorIdleSummaries.delete(accountId);
        this.#valorIdleStatuses.delete(accountId);
        this.#summaryObservedAt.delete(accountId);
        if (entry && this.#focusedByGroup.get(entry.groupId) === accountId) {
            this.#focusedByGroup.delete(entry.groupId);
            const fallback = [...this.#windows].find(([, candidate]) => candidate.groupId === entry.groupId)?.[0];
            if (fallback)
                this.#focusedByGroup.set(entry.groupId, fallback);
        }
        const closed = entry?.handle.close();
        this.#applyVisibility();
        await closed;
        return { accountId, groupId: entry?.groupId ?? "", status: "stopped" };
    }
    dispose() {
        if (this.#disposed)
            return;
        this.#disposed = true;
        this.#huntCheckAccounts.clear();
        const entries = [...this.#windows.values()];
        // Remove every session before closing any view, so destroyed callbacks cannot select a fallback.
        this.#windows.clear();
        this.#focusedByGroup.clear();
        this.#backgroundModes.clear();
        this.#pokeIdleSummaries.clear();
        this.#grandLineSummaries.clear();
        this.#valorIdleSummaries.clear();
        this.#valorIdleStatuses.clear();
        this.#summaryObservedAt.clear();
        this.#selectedGroupId = null;
        for (const entry of entries)
            void Promise.resolve(entry.handle.close()).catch(() => { });
    }
    status(accountId) {
        return this.#windows.has(accountId) ? "running" : "stopped";
    }
    reload(accountId) {
        const entry = this.#windows.get(accountId);
        if (!entry?.handle.reload)
            return false;
        entry.handle.reload();
        return true;
    }
    reportPokeIdleSummary(accountId, senderWebContentsId, value) {
        const entry = this.#windows.get(accountId);
        if (!entry?.isPokeIdle || entry.handle.getWebContentsId?.() !== senderWebContentsId)
            return false;
        const summary = (0, pokeidle_summary_js_1.sanitizePokeIdleSummary)(value);
        if (!summary)
            return false;
        const previous = this.#pokeIdleSummaries.get(accountId);
        const sameSession = summary.sessionStartedAt != null
            && previous?.sessionStartedAt === summary.sessionStartedAt;
        const bestPokemon = sameSession && previous?.bestPokemon && captureOutranks(previous.bestPokemon, summary.bestPokemon)
            ? previous.bestPokemon
            : summary.bestPokemon;
        this.#pokeIdleSummaries.set(accountId, { ...summary, bestPokemon });
        this.#summaryObservedAt.set(accountId, Date.now());
        return true;
    }
    pokeIdleSummary(accountId) {
        return this.#pokeIdleSummaries.get(accountId) ?? null;
    }
    summaryObservedAt(accountId) {
        return this.#summaryObservedAt.get(accountId) ?? null;
    }
    reportGrandLineSummary(accountId, senderWebContentsId, value) {
        const entry = this.#windows.get(accountId);
        if (!entry?.isGrandLine || entry.handle.getWebContentsId?.() !== senderWebContentsId)
            return false;
        const summary = (0, grand_line_summary_js_1.sanitizeGrandLineSummary)(value);
        if (!summary)
            return false;
        this.#grandLineSummaries.set(accountId, summary);
        this.#summaryObservedAt.set(accountId, Date.now());
        return true;
    }
    grandLineSummary(accountId) {
        return this.#grandLineSummaries.get(accountId) ?? null;
    }
    reportValorIdleSummary(accountId, senderWebContentsId, value) {
        const entry = this.#windows.get(accountId);
        if (!entry?.isValorIdle || entry.handle.getWebContentsId?.() !== senderWebContentsId)
            return false;
        const summary = (0, valor_idle_summary_js_1.sanitizeValorIdleSummary)(value);
        if (!summary)
            return false;
        this.#valorIdleSummaries.set(accountId, summary);
        this.#valorIdleStatuses.delete(accountId);
        return true;
    }
    valorIdleSummary(accountId) {
        return this.#valorIdleSummaries.get(accountId) ?? null;
    }
    reportValorIdleStatus(accountId, senderWebContentsId, value) {
        const entry = this.#windows.get(accountId);
        if (!entry?.isValorIdle || entry.handle.getWebContentsId?.() !== senderWebContentsId)
            return false;
        if (value === null) {
            this.#valorIdleStatuses.delete(accountId);
            return true;
        }
        if (value !== "login-required")
            return false;
        this.#valorIdleStatuses.set(accountId, value);
        return true;
    }
    valorIdleStatus(accountId) {
        return this.#valorIdleStatuses.get(accountId) ?? null;
    }
    async waitUntilLoaded(accountId) {
        await this.#windows.get(accountId)?.handle.ready;
    }
    async claimPokeIdlePass(accountId) {
        const entry = this.#windows.get(accountId);
        if (!entry || !entry.isPokeIdle)
            return "not-running";
        if (!entry.handle.claimPokeIdlePass)
            return "failed";
        return entry.handle.claimPokeIdlePass(accountId === this.selectedAccountId());
    }
    selectGroup(groupId) {
        this.#selectedGroupId = groupId;
        this.#applyVisibility();
    }
    setGlobalEconomy(enabled) {
        this.#globalEconomy = enabled;
        this.#applyVisibility();
    }
    setBackgrounded(backgrounded) {
        this.#backgrounded = backgrounded;
        this.#applyVisibility();
    }
    setOccluded(occluded) {
        this.#occluded = occluded;
        this.#applyVisibility();
    }
    setBackgroundMode(accountId, mode) {
        this.#backgroundModes.set(accountId, mode);
        this.#applyVisibility();
    }
    setPokeIdleAutoHuntModes(modes) {
        for (const [accountId, mode] of modes) {
            if (this.#pokeIdleHuntModes.get(accountId) === mode)
                continue;
            this.#pokeIdleHuntModes.set(accountId, mode);
            const entry = this.#windows.get(accountId);
            if (entry?.isPokeIdle)
                entry.handle.setPokeIdleAutoHuntMode?.(mode);
        }
    }
    setHuntCheckActive(accountId, active) {
        if (active)
            this.#huntCheckAccounts.add(accountId);
        else
            this.#huntCheckAccounts.delete(accountId);
        this.#applyVisibility();
    }
    updateBounds(bounds) {
        if (this.#disposed)
            return;
        for (const entry of this.#windows.values())
            entry.handle.setBounds(bounds);
    }
    globalEconomyEnabled() {
        return this.#globalEconomy;
    }
    selectedAccountId() {
        if (this.#disposed || this.#backgrounded || !this.#selectedGroupId)
            return null;
        const accountId = this.#focusedByGroup.get(this.#selectedGroupId);
        return accountId && this.#windows.has(accountId) ? accountId : null;
    }
    snapshot() {
        return [...this.#windows].map(([accountId, entry]) => ({ accountId, groupId: entry.groupId, status: "running" }));
    }
    processBindings() {
        return [...this.#windows].map(([accountId, entry]) => ({
            accountId,
            groupId: entry.groupId,
            processId: entry.handle.getProcessId?.() ?? null,
        }));
    }
    #applyVisibility() {
        if (this.#disposed)
            return;
        const focusedAccount = this.#selectedGroupId ? this.#focusedByGroup.get(this.#selectedGroupId) : undefined;
        for (const [accountId, entry] of this.#windows) {
            const visible = !this.#backgrounded && !this.#occluded && accountId === focusedAccount;
            const checking = this.#huntCheckAccounts.has(accountId);
            entry.handle.setBackgroundThrottling(this.#globalEconomy && !visible && !checking);
            // Scene mode lets the game update while the daily check is running.
            if (checking && entry.isPokeIdle)
                entry.handle.setGameMode("scene");
            // Game modes are applied only while a session is outside the foreground.
            if (this.#globalEconomy && !visible && !checking) {
                entry.handle.setGameMode(this.#backgroundModes.get(accountId) ?? "ultra");
            }
            if (visible)
                entry.handle.show();
            else
                entry.handle.hide();
        }
    }
}
exports.GameSessionManager = GameSessionManager;
function captureOutranks(left, right) {
    if (!left)
        return false;
    if (!right)
        return true;
    if (left.shiny !== right.shiny)
        return left.shiny;
    if (left.note == null)
        return false;
    return right.note == null || left.note > right.note;
}
function partitionForAccount(accountId) {
    return `persist:idle-francis-${accountId}`;
}
//# sourceMappingURL=game-session-manager.js.map