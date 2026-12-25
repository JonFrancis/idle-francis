import type { GameAccount, PokeIdleAutoHuntMode } from "./game-library.js";
import type { PokeIdlePassClaimResult } from "./pokeidle-pass-automation.js";
import type { GrandLineDailyRewardResult } from "./grand-line-daily-reward-validation.js";
import { sanitizePokeIdleSummary, type PokeIdleSummaryPayload } from "./pokeidle-summary.js";
import { sanitizeGrandLineSummary, type GrandLineSummaryPayload } from "./grand-line-summary.js";
import { sanitizeValorIdleSummary, type ValorIdleSummaryPayload } from "./valor-idle-summary.js";
import { getGameIntegration } from "./integrations.js";

export interface GameWindowHandle {
  ready?: Promise<void>;
  getProcessId?(): number | null;
  getWebContentsId?(): number | null;
  show(): void;
  hide(): void;
  focus(): void;
  close(): void | Promise<void>;
  setBackgroundThrottling(enabled: boolean): void;
  setBounds(bounds: GameViewBounds): void;
  setGameMode(mode: string): void;
  setAudioMuted?(muted: boolean): void;
  setPokeIdleAutoHuntMode?(mode: PokeIdleAutoHuntMode): void;
  setGrandLineAutoEnter?(enabled: boolean): void;
  claimPokeIdlePass?(keepPassOpen: boolean): Promise<PokeIdlePassClaimResult>;
  claimGrandLineDailyReward?(): Promise<GrandLineDailyRewardResult>;
}

export interface GameViewBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface GameWindowFactory {
  create(input: { accountId: string; groupId: string; partition: string; url: string; onClosed: () => void }): GameWindowHandle;
}

export interface GameSessionState {
  accountId: string;
  groupId: string;
  status: "stopped" | "running";
}

export class GameSessionManager {
  readonly #windows = new Map<string, { groupId: string; isPokeIdle: boolean; isGrandLine: boolean; isValorIdle: boolean; handle: GameWindowHandle }>();
  readonly #focusedByGroup = new Map<string, string>();
  readonly #backgroundModes = new Map<string, string>();
  readonly #pokeIdleSummaries = new Map<string, PokeIdleSummaryPayload>();
  readonly #grandLineSummaries = new Map<string, GrandLineSummaryPayload>();
  readonly #valorIdleSummaries = new Map<string, ValorIdleSummaryPayload>();
  readonly #valorIdleStatuses = new Map<string, "login-required">();
  readonly #summaryObservedAt = new Map<string, number>();
  #selectedGroupId: string | null = null;
  readonly #huntCheckAccounts = new Set<string>();
  readonly #pokeIdleHuntModes = new Map<string, PokeIdleAutoHuntMode>();
  readonly #mutedAccountIds = new Set<string>();
  #globalEconomy = true;
  #backgrounded = false;
  #windowFocused = true;
  #occluded = false;
  #disposed = false;

  constructor(
    private readonly factory: GameWindowFactory,
    private readonly onSessionClosed: (accountId: string) => void = () => {},
  ) {}

  start(groupId: string, account: GameAccount, url: string): GameSessionState {
    if (this.#disposed) throw new Error("O aplicativo está sendo encerrado.");
    const existing = this.#windows.get(account.id);
    if (existing) {
      if (existing.isPokeIdle) existing.handle.setPokeIdleAutoHuntMode?.(this.#pokeIdleHuntModes.get(account.id) ?? account.autoHuntMode ?? "xp");
      existing.handle.setGrandLineAutoEnter?.(account.autoGrandLineEnter === true);
      existing.handle.setAudioMuted?.(this.#mutedAccountIds.has(account.id));
      this.#focusedByGroup.set(groupId, account.id);
      this.#selectedGroupId = groupId;
      this.#applyVisibility();
      existing.handle.focus();
      return { accountId: account.id, groupId, status: "running" };
    }

    this.#valorIdleStatuses.delete(account.id);
    let window: GameWindowHandle;
    window = this.factory.create({
      accountId: account.id,
      groupId,
      partition: partitionForAccount(account.id),
      url,
      onClosed: () => {
        if (this.#windows.get(account.id)?.handle !== window) return;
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
          if (fallback) this.#focusedByGroup.set(groupId, fallback);
        }
        if (this.#selectedGroupId === groupId) this.#applyVisibility();
      },
    });
    const integrationId = getGameIntegration(url)?.id;
    this.#windows.set(account.id, {
      groupId,
      isPokeIdle: integrationId === "pokeidle",
      isGrandLine: integrationId === "grand-line-idleverse",
      isValorIdle: integrationId === "valor-idle",
      handle: window,
    });
    if (integrationId === "pokeidle") window.setPokeIdleAutoHuntMode?.(this.#pokeIdleHuntModes.get(account.id) ?? account.autoHuntMode ?? "xp");
    if (integrationId === "grand-line-idleverse") window.setGrandLineAutoEnter?.(account.autoGrandLineEnter === true);
    window.setAudioMuted?.(this.#mutedAccountIds.has(account.id));
    const defaultBackgroundMode = integrationId === "grand-line-idleverse"
      ? "light"
      : account.backgroundMode ?? "ultra";
    this.#backgroundModes.set(account.id, defaultBackgroundMode);
    if (!this.#huntCheckAccounts.has(account.id)) {
      this.#focusedByGroup.set(groupId, account.id);
      this.#selectedGroupId = groupId;
    }
    this.#applyVisibility();
    if (!this.#huntCheckAccounts.has(account.id)) window.focus();
    return { accountId: account.id, groupId, status: "running" };
  }

  async stop(accountId: string): Promise<GameSessionState> {
    const entry = this.#windows.get(accountId);
    this.#windows.delete(accountId);
    this.#backgroundModes.delete(accountId);
    this.#pokeIdleSummaries.delete(accountId);
    this.#grandLineSummaries.delete(accountId);
    this.#valorIdleSummaries.delete(accountId);
    this.#summaryObservedAt.delete(accountId);
    if (entry && this.#focusedByGroup.get(entry.groupId) === accountId) {
      this.#focusedByGroup.delete(entry.groupId);
      const fallback = [...this.#windows].find(([, candidate]) => candidate.groupId === entry.groupId)?.[0];
      if (fallback) this.#focusedByGroup.set(entry.groupId, fallback);
    }
    const closed = entry?.handle.close();
    this.#applyVisibility();
    await closed;
    return { accountId, groupId: entry?.groupId ?? "", status: "stopped" };
  }

  dispose(): void {
    if (this.#disposed) return;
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
    this.#summaryObservedAt.clear();
    this.#selectedGroupId = null;
    for (const entry of entries) void Promise.resolve(entry.handle.close()).catch(() => {});
  }

  status(accountId: string): GameSessionState["status"] {
    return this.#windows.has(accountId) ? "running" : "stopped";
  }

  reportPokeIdleSummary(accountId: string, senderWebContentsId: number, value: unknown): boolean {
    const entry = this.#windows.get(accountId);
    if (!entry?.isPokeIdle || entry.handle.getWebContentsId?.() !== senderWebContentsId) return false;
    const summary = sanitizePokeIdleSummary(value);
    if (!summary) return false;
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

  pokeIdleSummary(accountId: string): PokeIdleSummaryPayload | null {
    return this.#pokeIdleSummaries.get(accountId) ?? null;
  }

  summaryObservedAt(accountId: string): number | null {
    return this.#summaryObservedAt.get(accountId) ?? null;
  }

  reportGrandLineSummary(accountId: string, senderWebContentsId: number, value: unknown): boolean {
    const entry = this.#windows.get(accountId);
    if (!entry?.isGrandLine || entry.handle.getWebContentsId?.() !== senderWebContentsId) return false;
    const summary = sanitizeGrandLineSummary(value);
    if (!summary) return false;
    this.#grandLineSummaries.set(accountId, summary);
    this.#summaryObservedAt.set(accountId, Date.now());
    return true;
  }

  grandLineSummary(accountId: string): GrandLineSummaryPayload | null {
    return this.#grandLineSummaries.get(accountId) ?? null;
  }

  reportValorIdleSummary(accountId: string, senderWebContentsId: number, value: unknown): boolean {
    const entry = this.#windows.get(accountId);
    if (!entry?.isValorIdle || entry.handle.getWebContentsId?.() !== senderWebContentsId) return false;
    const summary = sanitizeValorIdleSummary(value);
    if (!summary) return false;
    this.#valorIdleSummaries.set(accountId, summary);
    this.#valorIdleStatuses.delete(accountId);
    return true;
  }

  valorIdleSummary(accountId: string): ValorIdleSummaryPayload | null {
    return this.#valorIdleSummaries.get(accountId) ?? null;
  }

  reportValorIdleStatus(accountId: string, senderWebContentsId: number, value: unknown): boolean {
    const entry = this.#windows.get(accountId);
    if (!entry?.isValorIdle || entry.handle.getWebContentsId?.() !== senderWebContentsId) return false;
    if (value === null) {
      this.#valorIdleStatuses.delete(accountId);
      return true;
    }
    if (value !== "login-required") return false;
    this.#valorIdleStatuses.set(accountId, value);
    return true;
  }

  valorIdleStatus(accountId: string): "login-required" | null {
    return this.#valorIdleStatuses.get(accountId) ?? null;
  }

  async waitUntilLoaded(accountId: string): Promise<void> {
    await this.#windows.get(accountId)?.handle.ready;
  }

  async claimPokeIdlePass(accountId: string): Promise<PokeIdlePassClaimResult> {
    const entry = this.#windows.get(accountId);
    if (!entry || !entry.isPokeIdle) return "not-running";
    if (!entry.handle.claimPokeIdlePass) return "failed";
    return entry.handle.claimPokeIdlePass(accountId === this.selectedAccountId());
  }

  async claimGrandLineDailyReward(accountId: string): Promise<GrandLineDailyRewardResult> {
    const entry = this.#windows.get(accountId);
    if (!entry || !entry.isGrandLine) return "failed:not-running";
    if (!entry.handle.claimGrandLineDailyReward) return "failed:not-ready";
    try { return await entry.handle.claimGrandLineDailyReward(); }
    catch { return "failed:automation-error"; }
  }

  selectGroup(groupId: string): void {
    this.#selectedGroupId = groupId;
    this.#applyVisibility();
  }

  setGlobalEconomy(enabled: boolean): void {
    this.#globalEconomy = enabled;
    this.#applyVisibility();
  }

  setBackgrounded(backgrounded: boolean): void {
    this.#backgrounded = backgrounded;
    this.#applyVisibility();
  }

  setOccluded(occluded: boolean): void {
    this.#occluded = occluded;
    this.#applyVisibility();
  }

  setWindowFocused(focused: boolean): void {
    this.#windowFocused = focused;
    this.#applyVisibility();
  }

  setBackgroundMode(accountId: string, mode: string): void {
    this.#backgroundModes.set(accountId, mode);
    this.#applyVisibility();
  }

  setAccountAudioMuted(accountId: string, muted: boolean): void {
    if (muted) this.#mutedAccountIds.add(accountId);
    else this.#mutedAccountIds.delete(accountId);
    this.#windows.get(accountId)?.handle.setAudioMuted?.(muted);
  }

  isAccountAudioMuted(accountId: string): boolean {
    return this.#mutedAccountIds.has(accountId);
  }

  setPokeIdleAutoHuntModes(modes: ReadonlyMap<string, PokeIdleAutoHuntMode>): void {
    for (const [accountId, mode] of modes) {
      if (this.#pokeIdleHuntModes.get(accountId) === mode) continue;
      this.#pokeIdleHuntModes.set(accountId, mode);
      const entry = this.#windows.get(accountId);
      if (entry?.isPokeIdle) entry.handle.setPokeIdleAutoHuntMode?.(mode);
    }
  }

  setHuntCheckActive(accountId: string, active: boolean): void {
    if (active) this.#huntCheckAccounts.add(accountId);
    else this.#huntCheckAccounts.delete(accountId);
    this.#applyVisibility();
  }

  updateBounds(bounds: GameViewBounds): void {
    if (this.#disposed) return;
    for (const entry of this.#windows.values()) entry.handle.setBounds(bounds);
  }

  globalEconomyEnabled(): boolean {
    return this.#globalEconomy;
  }

  selectedAccountId(): string | null {
    if (this.#disposed || this.#backgrounded || !this.#selectedGroupId) return null;
    const accountId = this.#focusedByGroup.get(this.#selectedGroupId);
    return accountId && this.#windows.has(accountId) ? accountId : null;
  }

  snapshot(): GameSessionState[] {
    return [...this.#windows].map(([accountId, entry]) => ({ accountId, groupId: entry.groupId, status: "running" }));
  }

  processBindings(): Array<{ accountId: string; groupId: string; processId: number | null }> {
    return [...this.#windows].map(([accountId, entry]) => ({
      accountId,
      groupId: entry.groupId,
      processId: entry.handle.getProcessId?.() ?? null,
    }));
  }

  #applyVisibility(): void {
    if (this.#disposed) return;
    const focusedAccount = this.#selectedGroupId ? this.#focusedByGroup.get(this.#selectedGroupId) : undefined;
    for (const [accountId, entry] of this.#windows) {
      const visible = !this.#backgrounded && !this.#occluded && accountId === focusedAccount;
      const foreground = visible && this.#windowFocused;
      const checking = this.#huntCheckAccounts.has(accountId);
      entry.handle.setBackgroundThrottling(this.#globalEconomy && !foreground && !checking);
      // Scene mode lets the game update while the daily check is running.
      if (checking && entry.isPokeIdle) entry.handle.setGameMode("scene");
      // Game modes are applied only while a session is outside the foreground.
      if (this.#globalEconomy && !foreground && !checking) {
        entry.handle.setGameMode(this.#backgroundModes.get(accountId) ?? "ultra");
      }
      if (visible) entry.handle.show();
      else entry.handle.hide();
    }
  }
}

function captureOutranks(
  left: PokeIdleSummaryPayload["bestPokemon"],
  right: PokeIdleSummaryPayload["bestPokemon"],
): boolean {
  if (!left) return false;
  if (!right) return true;
  if (left.shiny !== right.shiny) return left.shiny;
  if (left.note == null) return false;
  return right.note == null || left.note > right.note;
}

export function partitionForAccount(accountId: string): string {
  return `persist:idle-francis-${accountId}`;
}
