import type { GameAccount } from "./game-library.js";

export interface GameWindowHandle {
  show(): void;
  hide(): void;
  focus(): void;
  close(): void;
  setBackgroundThrottling(enabled: boolean): void;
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
  readonly #windows = new Map<string, { groupId: string; handle: GameWindowHandle }>();
  readonly #focusedByGroup = new Map<string, string>();
  #selectedGroupId: string | null = null;
  #globalEconomy = true;

  constructor(
    private readonly factory: GameWindowFactory,
    private readonly onSessionClosed: (accountId: string) => void = () => {},
  ) {}

  start(groupId: string, account: GameAccount, url: string): GameSessionState {
    const existing = this.#windows.get(account.id);
    if (existing) {
      this.#focusedByGroup.set(groupId, account.id);
      this.#selectedGroupId = groupId;
      this.#applyVisibility();
      existing.handle.focus();
      return { accountId: account.id, groupId, status: "running" };
    }

    let window: GameWindowHandle;
    window = this.factory.create({
      accountId: account.id,
      groupId,
      partition: partitionForAccount(account.id),
      url,
      onClosed: () => {
        if (this.#windows.get(account.id)?.handle !== window) return;
        this.#windows.delete(account.id);
        this.onSessionClosed(account.id);
        if (this.#focusedByGroup.get(groupId) === account.id) {
          this.#focusedByGroup.delete(groupId);
          const fallback = [...this.#windows].find(([, entry]) => entry.groupId === groupId)?.[0];
          if (fallback) this.#focusedByGroup.set(groupId, fallback);
        }
        if (this.#selectedGroupId === groupId) this.#applyVisibility();
      },
    });
    this.#windows.set(account.id, { groupId, handle: window });
    this.#focusedByGroup.set(groupId, account.id);
    this.#selectedGroupId = groupId;
    this.#applyVisibility();
    window.focus();
    return { accountId: account.id, groupId, status: "running" };
  }

  stop(accountId: string): GameSessionState {
    const entry = this.#windows.get(accountId);
    entry?.handle.close();
    this.#windows.delete(accountId);
    if (entry && this.#focusedByGroup.get(entry.groupId) === accountId) this.#focusedByGroup.delete(entry.groupId);
    return { accountId, groupId: entry?.groupId ?? "", status: "stopped" };
  }

  status(accountId: string): GameSessionState["status"] {
    return this.#windows.has(accountId) ? "running" : "stopped";
  }

  selectGroup(groupId: string): void {
    this.#selectedGroupId = groupId;
    this.#applyVisibility();
  }

  setGlobalEconomy(enabled: boolean): void {
    this.#globalEconomy = enabled;
    this.#applyVisibility();
  }

  globalEconomyEnabled(): boolean {
    return this.#globalEconomy;
  }

  snapshot(): GameSessionState[] {
    return [...this.#windows].map(([accountId, entry]) => ({ accountId, groupId: entry.groupId, status: "running" }));
  }

  #applyVisibility(): void {
    const focusedAccount = this.#selectedGroupId ? this.#focusedByGroup.get(this.#selectedGroupId) : undefined;
    for (const [accountId, entry] of this.#windows) {
      const visible = accountId === focusedAccount;
      entry.handle.setBackgroundThrottling(this.#globalEconomy && !visible);
      if (visible) entry.handle.show();
      else entry.handle.hide();
    }
  }
}

export function partitionForAccount(accountId: string): string {
  return `persist:idle-francis-${accountId}`;
}
