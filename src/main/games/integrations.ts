import type { GameGroup } from "./game-library.js";

export interface GameIntegration {
  id: string;
  name: string;
  accountLimit?: number;
  accountRuleNote?: string;
  supportsBackgroundModes: boolean;
}

export const POKEIDLE_MODES = ["scene", "optimized", "economy", "ultra"] as const;
export type PokeIdleMode = (typeof POKEIDLE_MODES)[number];

const integrations: Array<{ integration: GameIntegration; hosts: string[]; authHosts?: string[] }> = [
  {
    integration: {
      id: "pokeidle",
      name: "PokéIdle",
      accountLimit: 4,
      accountRuleNote: "Os termos contam as contas usadas em todas as redes e dispositivos, limitam quatro por pessoa e por rede e proíbem VPN, VPS ou proxy.",
      supportsBackgroundModes: true,
    },
    hosts: ["pokeidle.io"],
    authHosts: ["google.com", "gstatic.com", "googleusercontent.com", "youtube.com", "discord.com", "twitch.tv", "kick.com", "challenges.cloudflare.com"],
  },
  {
    integration: {
      id: "grand-line-idleverse",
      name: "Grand Line IdleVerse",
      accountLimit: 2,
      accountRuleNote: "Os termos limitam a duas contas por pessoa e por IP e proíbem automação externa não autorizada. Com a economia global ligada, o Idle Francis seleciona Modo Light quando esta sessão perde o foco. A entrada automática em Jogar fica ativa em todas as contas e só age quando uma sessão já está autenticada.",
      supportsBackgroundModes: false,
    },
    hosts: ["grandline.idleverse.online"],
    authHosts: ["google.com", "gstatic.com", "googleusercontent.com"],
  },
  {
    integration: {
      id: "valor-idle",
      name: "Valor Idle",
      supportsBackgroundModes: false,
    },
    hosts: ["valoridle.com.br"],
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
  const authHosts = integrations.find(({ hosts }) => hosts.some((domain) => game.hostname === domain || game.hostname.endsWith(`.${domain}`)))?.authHosts ?? [];
  return authHosts.some((domain) => host === domain || host.endsWith(`.${domain}`))
    || (authHosts.includes("google.com") && /(^|\.)google\.[a-z.]{2,6}$/i.test(host));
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
    throw new Error(`${integration.name} permite até ${integration.accountLimit} contas por pessoa neste aplicativo.`);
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
    throw new Error(`O endereço de ${integration.name} não pode ser usado neste grupo porque passaria do limite de ${integration.accountLimit} contas.`);
  }
}
