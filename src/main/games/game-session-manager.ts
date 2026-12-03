import type { GameAccount } from "./game-library.js";

export interface GameWindowHandle {
  show(): void;
  focus(): void;
  close(): void;
}

export interface GameWindowFactory {
  create(input: { accountId: string; partition: string; url: string; onClosed: () => void }): GameWindowHandle;
}

export interface GameSessionState {
  accountId: string;
  status: "stopped" | "running";
}

export class GameSessionManager {
  readonly #windows = new Map<string, GameWindowHandle>();

  constructor(private readonly factory: GameWindowFactory) {}

  start(account: GameAccount, url: string): GameSessionState {
    const existing = this.#windows.get(account.id);
    if (existing) {
      existing.show();
      existing.focus();
      return { accountId: account.id, status: "running" };
    }

    let window: GameWindowHandle;
    window = this.factory.create({
      accountId: account.id,
      partition: partitionForAccount(account.id),
      url,
      onClosed: () => {
        if (this.#windows.get(account.id) === window) this.#windows.delete(account.id);
      },
    });
    this.#windows.set(account.id, window);
    window.show();
    return { accountId: account.id, status: "running" };
  }

  stop(accountId: string): GameSessionState {
    this.#windows.get(accountId)?.close();
    this.#windows.delete(accountId);
    return { accountId, status: "stopped" };
  }

  status(accountId: string): GameSessionState["status"] {
    return this.#windows.has(accountId) ? "running" : "stopped";
  }

  snapshot(): GameSessionState[] {
    return [...this.#windows.keys()].map((accountId) => ({ accountId, status: "running" }));
  }
}

export function partitionForAccount(accountId: string): string {
  return `persist:idle-francis-${accountId}`;
}
