import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { isPokeIdleMode, type PokeIdleMode } from "./integrations.js";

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
    this.#groups.push(group);
    await this.#persist();
    return this.#copyGroup(group);
  }

  async updateGroup(id: string, name: string, url: string): Promise<GameGroup> {
    const group = this.#requireGroup(id);
    group.name = requireName(name, "Game group name");
    group.url = normalizeGameUrl(url);
    await this.#persist();
    return this.#copyGroup(group);
  }

  async deleteGroup(id: string): Promise<void> {
    this.#requireGroup(id);
    this.#groups = this.#groups.filter((group) => group.id !== id);
    await this.#persist();
  }

  async createAccount(groupId: string, name: string): Promise<GameAccount> {
    const account: GameAccount = { id: randomUUID(), name: requireName(name, "Account name"), backgroundMode: "ultra" };
    this.#requireGroup(groupId).accounts.push(account);
    await this.#persist();
    return { ...account };
  }

  async renameAccount(groupId: string, accountId: string, name: string): Promise<GameAccount> {
    const account = this.#requireAccount(groupId, accountId);
    account.name = requireName(name, "Account name");
    await this.#persist();
    return { ...account };
  }

  async setBackgroundMode(groupId: string, accountId: string, backgroundMode: PokeIdleMode): Promise<GameAccount> {
    const account = this.#requireAccount(groupId, accountId);
    account.backgroundMode = backgroundMode;
    await this.#persist();
    return { ...account };
  }

  async setRestoreOnLaunch(groupId: string, accountId: string, restoreOnLaunch: boolean): Promise<GameAccount> {
    const account = this.#requireAccount(groupId, accountId);
    account.restoreOnLaunch = restoreOnLaunch;
    await this.#persist();
    return { ...account };
  }

  async deleteAccount(groupId: string, accountId: string): Promise<void> {
    const group = this.#requireGroup(groupId);
    this.#requireAccount(groupId, accountId);
    group.accounts = group.accounts.filter((account) => account.id !== accountId);
    await this.#persist();
  }

  #requireGroup(id: string): GameGroup {
    const group = this.#groups.find((candidate) => candidate.id === id);
    if (!group) throw new Error(`Game group ${id} not found`);
    return group;
  }

  #requireAccount(groupId: string, accountId: string): GameAccount {
    const account = this.#requireGroup(groupId).accounts.find((candidate) => candidate.id === accountId);
    if (!account) throw new Error(`Account ${accountId} not found in game group ${groupId}`);
    return account;
  }

  #copyGroup(group: GameGroup): GameGroup {
    return { ...group, accounts: group.accounts.map((account) => ({ ...account })) };
  }

  async #persist(): Promise<void> {
    await mkdir(dirname(this.filePath), { recursive: true });
    const temporaryPath = `${this.filePath}.${randomUUID()}.tmp`;
    await writeFile(temporaryPath, `${JSON.stringify(this.#groups, null, 2)}\n`, { mode: 0o600 });
    await rename(temporaryPath, this.filePath);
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
