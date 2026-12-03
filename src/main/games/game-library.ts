import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { assertAccountCapacity, assertGroupAccountCapacity, isPokeIdleMode, type PokeIdleMode } from "./integrations.js";

export interface GameAccount {
  id: string;
  name: string;
  backgroundMode?: PokeIdleMode;
  restoreOnLaunch?: boolean;
}

export interface GameGroup {
  id: string;
  name: string;
  url: string;
  accounts: GameAccount[];
}

export class GameLibrary {
  #groups: GameGroup[] = [];
  #pending: Promise<unknown> = Promise.resolve();

  constructor(private readonly filePath: string) {}

  async load(): Promise<void> {
    try {
      const stored = await readFile(this.filePath, "utf8");
      const parsed: unknown = JSON.parse(stored);
      if (!isGameGroups(parsed)) {
        throw new Error("Stored game library has an invalid format");
      }
      this.#groups = parsed;
    } catch (error) {
      if (isMissingFile(error)) return;
      throw error;
    }
  }

  snapshot(): GameGroup[] {
    return this.#groups.map((group) => ({
      ...group,
      accounts: group.accounts.map((account) => ({ ...account })),
    }));
  }

  async createGroup(name: string, url: string): Promise<GameGroup> {
    const group: GameGroup = {
      id: randomUUID(),
      name: requireName(name, "Game group name"),
      url: normalizeGameUrl(url),
      accounts: [],
    };
    return this.#change((draft) => {
      draft.push(group);
      return this.#copyGroup(group);
    });
  }

  async updateGroup(id: string, name: string, url: string): Promise<GameGroup> {
    const validName = requireName(name, "Game group name");
    const validUrl = normalizeGameUrl(url);
    return this.#change((draft) => {
      assertGroupAccountCapacity(draft, id, validUrl);
      const group = this.#requireGroup(draft, id);
      group.name = validName;
      group.url = validUrl;
      return this.#copyGroup(group);
    });
  }

  async deleteGroup(id: string): Promise<void> {
    return this.#change((draft) => {
      this.#requireGroup(draft, id);
      draft.splice(draft.findIndex((group) => group.id === id), 1);
    });
  }

  async createAccount(groupId: string, name: string): Promise<GameAccount> {
    const account: GameAccount = { id: randomUUID(), name: requireName(name, "Account name"), backgroundMode: "ultra" };
    return this.#change((draft) => {
      assertAccountCapacity(draft, groupId);
      this.#requireGroup(draft, groupId).accounts.push(account);
      return { ...account };
    });
  }

  async renameAccount(groupId: string, accountId: string, name: string): Promise<GameAccount> {
    const validName = requireName(name, "Account name");
    return this.#change((draft) => {
      const account = this.#requireAccount(draft, groupId, accountId);
      account.name = validName;
      return { ...account };
    });
  }

  async setBackgroundMode(groupId: string, accountId: string, backgroundMode: PokeIdleMode): Promise<GameAccount> {
    return this.#change((draft) => {
      const account = this.#requireAccount(draft, groupId, accountId);
      account.backgroundMode = backgroundMode;
      return { ...account };
    });
  }

  async setRestoreOnLaunch(groupId: string, accountId: string, restoreOnLaunch: boolean): Promise<GameAccount> {
    return this.#change((draft) => {
      const account = this.#requireAccount(draft, groupId, accountId);
      account.restoreOnLaunch = restoreOnLaunch;
      return { ...account };
    });
  }

  async deleteAccount(groupId: string, accountId: string): Promise<void> {
    return this.#change((draft) => {
      const group = this.#requireGroup(draft, groupId);
      this.#requireAccount(draft, groupId, accountId);
      group.accounts = group.accounts.filter((account) => account.id !== accountId);
    });
  }

  #requireGroup(groups: GameGroup[], id: string): GameGroup {
    const group = groups.find((candidate) => candidate.id === id);
    if (!group) throw new Error(`Game group ${id} not found`);
    return group;
  }

  #requireAccount(groups: GameGroup[], groupId: string, accountId: string): GameAccount {
    const account = this.#requireGroup(groups, groupId).accounts.find((candidate) => candidate.id === accountId);
    if (!account) throw new Error(`Account ${accountId} not found in game group ${groupId}`);
    return account;
  }

  #copyGroup(group: GameGroup): GameGroup {
    return { ...group, accounts: group.accounts.map((account) => ({ ...account })) };
  }

  #change<T>(mutate: (draft: GameGroup[]) => T): Promise<T> {
    const operation = this.#pending.then(async () => {
      const draft = this.snapshot();
      const result = mutate(draft);
      await mkdir(dirname(this.filePath), { recursive: true });
      const temporaryPath = `${this.filePath}.${randomUUID()}.tmp`;
      await writeFile(temporaryPath, `${JSON.stringify(draft, null, 2)}\n`, { mode: 0o600 });
      await rename(temporaryPath, this.filePath);
      this.#groups = draft;
      return result;
    });
    this.#pending = operation.catch(() => {});
    return operation;
  }
}

function requireName(value: string, label: string): string {
  const name = value.trim();
  if (!name) throw new Error(`${label} cannot be empty`);
  if (name.length > 80) throw new Error(`${label} must be 80 characters or fewer`);
  return name;
}

function normalizeGameUrl(value: string): string {
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    throw new Error("Game address must be a valid http or https URL");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("Game address must use http or https");
  }
  return url.toString();
}

function isMissingFile(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "ENOENT";
}

function isGameGroups(value: unknown): value is GameGroup[] {
  return Array.isArray(value) && value.every((group) => {
    if (typeof group !== "object" || group === null) return false;
    const candidate = group as Record<string, unknown>;
    return typeof candidate.id === "string"
      && typeof candidate.name === "string"
      && typeof candidate.url === "string"
      && Array.isArray(candidate.accounts)
      && candidate.accounts.every((account) => {
        if (typeof account !== "object" || account === null) return false;
        const item = account as Record<string, unknown>;
        return typeof item.id === "string"
          && typeof item.name === "string"
          && (item.backgroundMode === undefined || isPokeIdleMode(item.backgroundMode))
          && (item.restoreOnLaunch === undefined || typeof item.restoreOnLaunch === "boolean");
      });
  });
}
