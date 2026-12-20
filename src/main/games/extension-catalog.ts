export interface StoreGameExtension {
  id: string;
  name: string;
  storeUrl: string;
  gameId: string;
}

export const ROTOM_SNIPER_EXTENSION_ID = "olccbpdjdkbfgondiiaicmlifhbcggmk";
export const POKEIDLE_HUNT_EXTENSION_ID = "mhnplloljgchpfpcpbhmcokmnefodjnh";

export const POKEIDLE_EXTENSIONS: readonly StoreGameExtension[] = [
  {
    id: POKEIDLE_HUNT_EXTENSION_ID,
    name: "/hunt for PokeIdle",
    storeUrl: "https://chromewebstore.google.com/detail/hunt-for-pokeidle/mhnplloljgchpfpcpbhmcokmnefodjnh",
    gameId: "pokeidle",
  },
  {
    id: ROTOM_SNIPER_EXTENSION_ID,
    name: "Rotom Sniper - Assistente PokéIdle",
    storeUrl: "https://chromewebstore.google.com/detail/rotom-sniper-assistente-p/olccbpdjdkbfgondiiaicmlifhbcggmk",
    gameId: "pokeidle",
  },
];

export function defaultExtensionIdsForGame(gameId: string | undefined): string[] {
  return gameId === "pokeidle" ? POKEIDLE_EXTENSIONS.map((extension) => extension.id) : [];
}

export function isStoreExtensionForGame(extensionId: string, gameId: string | undefined): boolean {
  const extension = POKEIDLE_EXTENSIONS.find((candidate) => candidate.id === extensionId);
  return Boolean(extension && extension.gameId === gameId);
}
