import { createHash } from "node:crypto";
import { readFile, rename, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { getGameIntegration, isPokeIdleMode } from "../games/integrations.js";
import { isPokeIdleAutoHuntMode, type GameAccount, type GameGroup } from "../games/game-library.js";

export interface LibrarySyncState {
  base: GameGroup[];
  groups: Record<string, string>;
  accounts: Record<string, string>;
}

const equal = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const nameKey = (name: string) => name.trim().normalize("NFC").toLocaleLowerCase("pt-BR");
const validId = (id: unknown): id is string => typeof id === "string"
  && /^[a-zA-Z0-9_-]{1,100}$/.test(id) && !["__proto__", "constructor", "prototype"].includes(id);

/** Accept only the fields that belong to the library. Browser storage is never included. */
export function parseSharedLibrary(value: unknown): GameGroup[] {
  if (!Array.isArray(value) || value.length > 200) throw new Error("Biblioteca inválida.");
  const ids = new Set<string>();
  const claim = (id: unknown) => {
    if (!validId(id) || ids.has(id)) throw new Error("Identificador de biblioteca inválido ou duplicado.");
    ids.add(id); return id;
  };
  const name = (n: unknown) => {
    if (typeof n !== "string" || !n.trim() || n.length > 80) throw new Error("Nome inválido.");
    return n;
  };
  const groups: GameGroup[] = value.map((raw: unknown) => {
    if (!raw || typeof raw !== "object") throw new Error("Jogo inválido.");
    const g = raw as Record<string, unknown>;
    if (typeof g.url !== "string" || g.url.length > 4096) throw new Error("Endereço inválido.");
    const url = new URL(g.url);
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) throw new Error("Endereço inválido.");
    if (!Array.isArray(g.accounts) || g.accounts.length > 500) throw new Error("Contas inválidas.");
    if (g.extensionIds !== undefined && (!Array.isArray(g.extensionIds) || g.extensionIds.length > 100
      || !g.extensionIds.every(x => typeof x === "string" && x.length > 0 && x.length <= 200))) throw new Error("Extensões inválidas.");
    const group: GameGroup = { id: claim(g.id), name: name(g.name), url: url.toString(), accounts: [],
      ...(g.extensionIds === undefined ? {} : { extensionIds: [...g.extensionIds as string[]] }) };
    group.accounts = g.accounts.map((rawAccount: unknown) => {
      if (!rawAccount || typeof rawAccount !== "object") throw new Error("Conta inválida.");
      const a = rawAccount as Record<string, unknown>;
      if (a.backgroundMode !== undefined && !isPokeIdleMode(a.backgroundMode)) throw new Error("Modo inválido.");
      if (a.autoHuntMode !== undefined && !isPokeIdleAutoHuntMode(a.autoHuntMode)) throw new Error("Hunt inválida.");
      if (a.autoGrandLineEnter !== undefined && typeof a.autoGrandLineEnter !== "boolean") throw new Error("Entrada inválida.");
      return { id: claim(a.id), name: name(a.name),
        ...(a.backgroundMode === undefined ? {} : { backgroundMode: a.backgroundMode as NonNullable<GameAccount["backgroundMode"]> }),
        ...(a.autoHuntMode === undefined ? {} : { autoHuntMode: a.autoHuntMode as NonNullable<GameAccount["autoHuntMode"]> }),
        ...(a.huntSyncName === undefined ? {} : { huntSyncName: name(a.huntSyncName) }),
        ...(a.autoGrandLineEnter === undefined ? {} : { autoGrandLineEnter: a.autoGrandLineEnter as boolean }) };
    });
    return group;
  });
  const counts = new Map<string, number>();
  for (const g of groups) {
    const integration = getGameIntegration(g.url);
    if (!integration?.accountLimit) continue;
    const total = (counts.get(integration.id) ?? 0) + g.accounts.length;
    if (total > integration.accountLimit) throw new Error("Limite de contas do jogo excedido.");
    counts.set(integration.id, total);
  }
  return groups;
}

export function libraryRevision(groups: GameGroup[]): string {
  return createHash("sha256").update(JSON.stringify(parseSharedLibrary(groups))).digest("hex");
}

function metadata(g: GameGroup) { const { accounts: _accounts, ...rest } = g; return rest; }

/** Three-way merge. Concurrent incompatible changes stop synchronization for review. */
export function mergeLibraries(base: GameGroup[], local: GameGroup[], remote: GameGroup[]): GameGroup[] {
  const mergeValue = <T>(before: T | undefined, here: T | undefined, there: T | undefined): T | undefined => {
    if (equal(here, there)) return here;
    if (equal(here, before)) return there;
    if (equal(there, before)) return here;
    throw new Error("Há alterações simultâneas incompatíveis na biblioteca.");
  };
  const mergeItems = <T extends { id: string }>(before: T[], here: T[], there: T[],
    combine: (b: T | undefined, l: T, r: T) => T): T[] => {
    const b = new Map(before.map(x => [x.id, x]));
    const l = new Map(here.map(x => [x.id, x]));
    const r = new Map(there.map(x => [x.id, x]));
    const ids = new Set([...there.map(x => x.id), ...here.map(x => x.id), ...before.map(x => x.id)]);
    const result: T[] = [];
    for (const id of ids) {
      const bv = b.get(id), lv = l.get(id), rv = r.get(id);
      const item = lv && rv ? combine(bv, lv, rv) : mergeValue(bv, lv, rv);
      if (item) result.push(item);
    }
    return result;
  };
  return parseSharedLibrary(mergeItems(base, local, remote, (b, l, r) => {
    const m = b ? mergeValue(metadata(b), metadata(l), metadata(r))! : metadata(r);
    const accounts = mergeItems(b?.accounts ?? [], l.accounts, r.accounts,
      (ba, la, ra) => ba ? mergeValue(ba, la, ra)! : ra);
    return { ...m, accounts };
  }));
}

/** Keep local Electron partition IDs stable when matching an existing installation. */
export function projectLocal(local: GameGroup[], remote: GameGroup[], previous: LibrarySyncState): LibrarySyncState & { projected: GameGroup[] } {
  const groups: Record<string, string> = {}, accounts: Record<string, string> = {};
  const usedGroups = new Set<string>(), usedAccounts = new Set<string>();
  const projected = local.map(g => {
    const candidates = remote.filter(r => r.url === g.url);
    const id = previous.groups[g.id] ?? (remote.some(r => r.id === g.id) ? g.id :
      candidates.length === 1 && !usedGroups.has(candidates[0]!.id) ? candidates[0]!.id : g.id);
    if (usedGroups.has(id)) throw new Error("Dois jogos locais correspondem ao mesmo jogo compartilhado.");
    usedGroups.add(id); groups[g.id] = id;
    const match = remote.find(r => r.id === id);
    return { ...g, id, accounts: g.accounts.map(a => {
      const matches = match?.accounts.filter(x => nameKey(x.name) === nameKey(a.name)) ?? [];
      const aid = previous.accounts[a.id] ?? (match?.accounts.some(x => x.id === a.id) ? a.id :
        matches.length === 1 && !usedAccounts.has(matches[0]!.id) ? matches[0]!.id : a.id);
      if (usedAccounts.has(aid)) throw new Error("Duas contas locais correspondem à mesma conta compartilhada.");
      usedAccounts.add(aid); accounts[a.id] = aid; return { ...a, id: aid };
    }) };
  });
  return { base: previous.base, groups, accounts, projected: parseSharedLibrary(projected) };
}

export function materializeLocal(shared: GameGroup[], mapping: Pick<LibrarySyncState, "groups" | "accounts">) {
  const reverse = (values: Record<string, string>) => new Map(Object.entries(values).map(([local, remote]) => [remote, local]));
  const groupIds = reverse(mapping.groups), accountIds = reverse(mapping.accounts);
  const groups: Record<string, string> = {}, accounts: Record<string, string> = {};
  const local = shared.map(g => {
    const id = groupIds.get(g.id) ?? g.id;
    groups[id] = g.id;
    return { ...g, id, accounts: g.accounts.map(a => {
      const aid = accountIds.get(a.id) ?? a.id;
      accounts[aid] = a.id; return { ...a, id: aid };
    }) };
  });
  return { local: parseSharedLibrary(local), groups, accounts };
}

export async function readLibrarySyncState(path: string): Promise<LibrarySyncState> {
  try {
    const state = JSON.parse(await readFile(path, "utf8")) as LibrarySyncState;
    if (!state || !state.groups || !state.accounts) throw new Error("Estado de sincronização inválido.");
    return { ...state, base: parseSharedLibrary(state.base) };
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "ENOENT")
      return { base: [], groups: {}, accounts: {} };
    throw error;
  }
}

export async function writeLibrarySyncState(path: string, state: LibrarySyncState): Promise<void> {
  const temp = path + "." + randomUUID() + ".tmp";
  await writeFile(temp, JSON.stringify(state), { mode: 0o600 });
  await rename(temp, path);
}
