import { createHash } from "node:crypto";
import { getGameIntegration } from "./integrations.js";
import type { GameGroup, PokeIdleAutoHuntMode } from "./game-library.js";

export interface HuntAccountPreference {
  key: string;
  mode: PokeIdleAutoHuntMode;
}

export function huntAccountKey(name: string): string {
  const normalized = name.trim().normalize("NFC").toLocaleLowerCase("pt-BR");
  return `h:${createHash("sha256").update(`pokeidle:${normalized}`).digest("hex")}`;
}

export function isHuntAccountKey(value: unknown): value is string {
  return typeof value === "string" && /^h:[a-f0-9]{64}$/.test(value);
}

/** Ambiguous local names must never share a preference. */
export function huntAccounts(groups: readonly GameGroup[]) {
  const accounts = groups.filter((group) => getGameIntegration(group.url)?.id === "pokeidle")
    .flatMap((group) => group.accounts.map((account) => ({
      account, group, key: huntAccountKey(account.huntSyncName || account.name),
      mode: account.autoHuntMode ?? "xp" as PokeIdleAutoHuntMode,
    })));
  const counts = new Map<string, number>();
  for (const { key } of accounts) counts.set(key, (counts.get(key) ?? 0) + 1);
  return accounts.filter(({ key }) => counts.get(key) === 1);
}
