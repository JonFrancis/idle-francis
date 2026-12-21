import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { assertAccountCapacity, assertGroupAccountCapacity, getGameIntegration, isPokeIdleMode, type PokeIdleMode } from "./integrations.js";
import { defaultExtensionIdsForGame, isStoreExtensionForGame } from "./extension-catalog.js";

export interface GameAccount {
  id: string;
  name: string;
  backgroundMode?: PokeIdleMode;
  autoHuntMode?: PokeIdleAutoHuntMode;
  huntSyncName?: string;
  autoGrandLineEnter?: boolean;
}

export const POKEIDLE_AUTO_HUNT_MODES = ["manual", "xp", "outland", "gold"] as const;
export type PokeIdleAutoHuntMode = (typeof POKEIDLE_AUTO_HUNT_MODES)[number];

export function isPokeIdleAutoHuntMode(value: unknown): value is PokeIdleAutoHuntMode {
  return POKEIDLE_AUTO_HUNT_MODES.some((mode) => mode === value);
}

export interface GameGroup {
  id: string;
  name: string;
  url: string;
  accounts: GameAccount[];
  extensionIds?: string[];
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
      let migrated = false;
      this.#groups = parsed.map((group) => {
        const gameId = getGameIntegration(group.url)?.id;
        const storedIds = Array.isArray(group.extensionIds)
          ? group.extensionIds
          : defaultExtensionIdsForGame(gameId);
        const extensionIds = storedIds.filter((id) => !isStoreExtensionForGame(id, "pokeidle") || gameId === "pokeidle");
        if (!Array.isArray(group.extensionIds) || extensionIds.length !== storedIds.length) migrated = true;
        const accounts = group.accounts.map((account) => {
          const cleanAccount = { ...account } as GameAccount & {
            autoXpHunt?: boolean;
            pokeBallsPromotionPurchasedAt?: unknown;
          };
          if ("pokeBallsPromotionPurchasedAt" in cleanAccount) {
            delete cleanAccount.pokeBallsPromotionPurchasedAt;
            migrated = true;
          }
          if (gameId === "pokeidle") {
            if (!isPokeIdleAutoHuntMode(cleanAccount.autoHuntMode)) {
              cleanAccount.autoHuntMode = cleanAccount.autoXpHunt === false ? "manual" : "xp";
              migrated = true;
            }
            if ("autoXpHunt" in cleanAccount) {
              delete cleanAccount.autoXpHunt;
              migrated = true;
            }
          } else {
            if ("autoHuntMode" in cleanAccount) {
              delete cleanAccount.autoHuntMode;
              migrated = true;
            }
            if ("autoXpHunt" in cleanAccount) {
              delete cleanAccount.autoXpHunt;
              migrated = true;
            }
          }
          if (gameId === "grand-line-idleverse" && cleanAccount.autoGrandLineEnter !== true) {
            cleanAccount.autoGrandLineEnter = true;
            migrated = true;
          }
          return cleanAccount;
        });
        return { ...group, accounts, extensionIds };
      });
      if (migrated) await this.#persist(this.#groups);
    } catch (error) {
      if (isMissingFile(error)) return;
      throw error;
    }
  }

  snapshot(): GameGroup[] {
    return this.#groups.map((group) => ({
      ...group,
      accounts: group.accounts.map((account) => ({ ...account })),
      extensionIds: [...(group.extensionIds ?? [])],
    }));
  }

  /** Replace the shared metadata only if no local edit occurred during synchronization. */
  async replaceFromSync(expected: GameGroup[], groups: GameGroup[]): Promise<void> {
    if (!isGameGroups(groups)) throw new Error("Biblioteca inválida.");
    await this.#change((draft) => {
      if (JSON.stringify(this.snapshot()) !== JSON.stringify(expected)) {
        throw new Error("A biblioteca mudou durante a sincronização.");
      }
      draft.splice(0, draft.length, ...groups);
    });
  }

  async createGroup(name: string, url: string): Promise<GameGroup> {
    const group: GameGroup = {
      id: randomUUID(),
      name: requireName(name, "Game group name"),
      url: normalizeGameUrl(url),
      accounts: [],
      extensionIds: defaultExtensionIdsForGame(getGameIntegration(url)?.id),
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
      if (getGameIntegration(group.url)?.id === "pokeidle" && getGameIntegration(validUrl)?.id !== "pokeidle") {
        group.extensionIds = (group.extensionIds ?? []).filter((extensionId) => !isStoreExtensionForGame(extensionId, "pokeidle"));
        for (const account of group.accounts) delete account.autoHuntMode;
      }
      if (getGameIntegration(validUrl)?.id === "pokeidle") {
        for (const account of group.accounts) account.autoHuntMode ??= "xp";
      }
      if (getGameIntegration(validUrl)?.id === "grand-line-idleverse") {
        for (const account of group.accounts) account.autoGrandLineEnter = true;
      } else {
        for (const account of group.accounts) delete account.autoGrandLineEnter;
      }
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
    return this.#change((draft) => {
      assertAccountCapacity(draft, groupId);
      const group = this.#requireGroup(draft, groupId);
      const account: GameAccount = {
        id: randomUUID(),
        name: requireName(name, "Account name"),
        backgroundMode: "ultra",
        ...(getGameIntegration(group.url)?.id === "pokeidle" ? { autoHuntMode: "xp" as const } : {}),
        ...(getGameIntegration(group.url)?.id === "grand-line-idleverse" ? { autoGrandLineEnter: true } : {}),
      };
      group.accounts.push(account);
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

  async setHuntSyncName(groupId: string, accountId: string, name: string): Promise<GameAccount> {
    const validName = requireName(name, "Nome de sincronização");
    return this.#change((draft) => {
      const group = this.#requireGroup(draft, groupId);
      if (getGameIntegration(group.url)?.id !== "pokeidle") throw new Error("A sincronização é exclusiva do PokéIdle.");
      const account = this.#requireAccount(draft, groupId, accountId);
      const key = validName.normalize("NFC").toLocaleLowerCase("pt-BR");
      const duplicate = draft.filter((item) => getGameIntegration(item.url)?.id === "pokeidle")
        .flatMap((item) => item.accounts).some((other) => other.id !== accountId
          && (other.huntSyncName || other.name).trim().normalize("NFC").toLocaleLowerCase("pt-BR") === key);
      if (duplicate) throw new Error("Outra conta já usa esse nome de sincronização.");
      account.huntSyncName = validName;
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

  async setPokeIdleAutoHuntMode(
    groupId: string,
    accountId: string,
    mode: PokeIdleAutoHuntMode,
  ): Promise<GameAccount> {
    if (!isPokeIdleAutoHuntMode(mode)) throw new Error("Invalid PokéIdle automatic Hunt criterion");
    return this.#change((draft) => {
      const group = this.#requireGroup(draft, groupId);
      if (getGameIntegration(group.url)?.id !== "pokeidle") {
        throw new Error("Automatic Hunt criteria are only available for PokéIdle accounts");
      }
      const account = this.#requireAccount(draft, groupId, accountId);
      account.autoHuntMode = mode;
      return { ...account };
    });
  }

  async setGroupExtensions(groupId: string, extensionIds: readonly string[]): Promise<GameGroup> {
    if (!Array.isArray(extensionIds) || extensionIds.some((id) => typeof id !== "string" || !id.trim())) {
      throw new Error("A lista de extensões do grupo é inválida.");
    }
    const uniqueIds = [...new Set(extensionIds)];
    return this.#change((draft) => {
      const group = this.#requireGroup(draft, groupId);
      const gameId = getGameIntegration(group.url)?.id;
      if (uniqueIds.some((id) => isStoreExtensionForGame(id, "pokeidle") && gameId !== "pokeidle")) {
        throw new Error("Estas extensões só podem ser usadas em um grupo do PokéIdle.");
      }
      group.extensionIds = uniqueIds;
      return this.#copyGroup(group);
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
    return { ...group, accounts: group.accounts.map((account) => ({ ...account })), extensionIds: [...(group.extensionIds ?? [])] };
  }

  #change<T>(mutate: (draft: GameGroup[]) => T): Promise<T> {
    const operation = this.#pending.then(async () => {
      const draft = this.snapshot();
      const result = mutate(draft);
      await this.#persist(draft);
      this.#groups = draft;
      return result;
    });
    this.#pending = operation.catch(() => {});
    return operation;
  }

  async #persist(groups: readonly GameGroup[]): Promise<void> {
    await mkdir(dirname(this.filePath), { recursive: true });
    const temporaryPath = `${this.filePath}.${randomUUID()}.tmp`;
    await writeFile(temporaryPath, `${JSON.stringify(groups, null, 2)}\n`, { mode: 0o600 });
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
      && (candidate.extensionIds === undefined || (Array.isArray(candidate.extensionIds) && candidate.extensionIds.every((id) => typeof id === "string")))
      && Array.isArray(candidate.accounts)
      && candidate.accounts.every((account) => {
        if (typeof account !== "object" || account === null) return false;
        const item = account as Record<string, unknown>;
        return typeof item.id === "string"
          && typeof item.name === "string"
          && (item.backgroundMode === undefined || isPokeIdleMode(item.backgroundMode))
          && (item.autoHuntMode === undefined || isPokeIdleAutoHuntMode(item.autoHuntMode))
          && (item.huntSyncName === undefined || typeof item.huntSyncName === "string" && item.huntSyncName.trim().length > 0 && item.huntSyncName.length <= 80)
          && (item.autoXpHunt === undefined || typeof item.autoXpHunt === "boolean")
          && (item.autoGrandLineEnter === undefined || typeof item.autoGrandLineEnter === "boolean");
      });
  });
}
