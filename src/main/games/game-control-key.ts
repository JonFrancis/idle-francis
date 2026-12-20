import { createHash } from "node:crypto";
import { getGameIntegration } from "./integrations.js";

export interface GameControlIdentity {
  name: string;
  url: string;
}

/** Stable across installations whose local group and account IDs differ. */
export function gameControlKey(game: GameControlIdentity): string {
  const integration = getGameIntegration(game.url);
  const identity = integration
    ? `integration:${integration.id}`
    : customGameIdentity(game.url);
  return `g:${createHash("sha256").update(identity).digest("hex")}`;
}

function customGameIdentity(url: string): string {
  const parsed = new URL(url);
  const path = parsed.pathname.replace(/\/+$/, "") || "/";
  return `url:${parsed.origin.toLowerCase()}${path}`;
}
