import type { GameGroup } from "./game-library.js";

export interface GameIntegration {
  id: string;
  name: string;
  accountLimit?: number;
  supportsBackgroundModes: boolean;
}

export const POKEIDLE_MODES = ["scene", "optimized", "economy", "ultra"] as const;
export type PokeIdleMode = (typeof POKEIDLE_MODES)[number];

const integrations: Array<{ integration: GameIntegration; hosts: string[] }> = [
  {
    integration: { id: "pokeidle", name: "PokéIdle", accountLimit: 4, supportsBackgroundModes: true },
    hosts: ["pokeidle.io"],
  },
];

export function getGameIntegration(url: string): GameIntegration | undefined {
  let hostname: string;
  try {
    hostname = new URL(url).hostname.toLowerCase();
  } catch {
    return undefined;
  }

  return integrations.find(({ hosts }) => hosts.some((host) => hostname === host || hostname.endsWith(`.${host}`)))?.integration;
}

export function isAllowedGamePopup(targetUrl: string, gameUrl: string): boolean {
  let target: URL;
  let game: URL;
  try {
    target = new URL(targetUrl);
    game = new URL(gameUrl);
  } catch {
    return false;
  }
  if (target.protocol !== "https:") return false;
  const host = target.hostname.toLowerCase();
  const gameHost = game.hostname.toLowerCase();
  if (host === gameHost || host.endsWith(`.${gameHost}`)) return true;
  if (getGameIntegration(gameUrl)?.id !== "pokeidle") return false;
  return POKEIDLE_AUTH_HOSTS.some((domain) => host === domain || host.endsWith(`.${domain}`))
    || /(^|\.)google\.[a-z.]{2,6}$/i.test(host);
}

export function isAllowedGameNavigation(targetUrl: string, gameUrl: string): boolean {
  let target: URL;
  let game: URL;
  try {
    target = new URL(targetUrl);
    game = new URL(gameUrl);
  } catch {
    return false;
  }
  const targetHost = target.hostname.toLowerCase();
  const gameHost = game.hostname.toLowerCase();
  if ((target.protocol === "https:" || target.protocol === "http:")
    && (targetHost === gameHost || targetHost.endsWith(`.${gameHost}`))) return true;
  return isAllowedGamePopup(targetUrl, gameUrl);
}

const POKEIDLE_AUTH_HOSTS = [
  "google.com", "gstatic.com", "googleusercontent.com", "youtube.com", "discord.com",
  "twitch.tv", "kick.com", "challenges.cloudflare.com",
];

export function isPokeIdleMode(value: unknown): value is PokeIdleMode {
  return typeof value === "string" && POKEIDLE_MODES.includes(value as PokeIdleMode);
}

export function assertAccountCapacity(groups: readonly GameGroup[], targetGroupId: string): void {
  const target = groups.find((group) => group.id === targetGroupId);
  if (!target) return;
  const integration = getGameIntegration(target.url);
  if (!integration?.accountLimit) return;

  const total = groups
    .filter((group) => getGameIntegration(group.url)?.id === integration.id)
    .reduce((count, group) => count + group.accounts.length, 0);
  if (total >= integration.accountLimit) {
    throw new Error(`${integration.name} permite até quatro contas por pessoa neste aplicativo.`);
  }
}

export function assertGroupAccountCapacity(groups: readonly GameGroup[], targetGroupId: string, nextUrl: string): void {
  const target = groups.find((group) => group.id === targetGroupId);
  if (!target) return;
  const integration = getGameIntegration(nextUrl);
  if (!integration?.accountLimit) return;

  const total = target.accounts.length + groups
    .filter((group) => group.id !== targetGroupId && getGameIntegration(group.url)?.id === integration.id)
    .reduce((count, group) => count + group.accounts.length, 0);
  if (total > integration.accountLimit) {
    throw new Error(`O endereço de ${integration.name} não pode ser usado neste grupo porque passaria do limite de quatro contas.`);
  }
}
