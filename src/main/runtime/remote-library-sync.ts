import type { GameGroup } from "../games/game-library.js";
import { DEFAULT_HOST_COORDINATOR_ORIGIN } from "./remote-host-control.js";
import { libraryRevision, materializeLocal, mergeLibraries, parseSharedLibrary, projectLocal,
  readLibrarySyncState, writeLibrarySyncState } from "./game-library-sync.js";

export class RemoteLibrarySync {
  #running = false;
  #timer: ReturnType<typeof setTimeout> | undefined;
  #stopped = false;
  #status: string | null = null;
  readonly #origin: string;

  constructor(private readonly statePath: string, private readonly snapshot: () => GameGroup[],
    private readonly apply: (expected: GameGroup[], next: GameGroup[]) => Promise<void>,
    origin = process.env.IDLE_FRANCIS_COORDINATOR_ORIGIN ?? DEFAULT_HOST_COORDINATOR_ORIGIN,
    private readonly fetcher: typeof fetch = fetch) {
    const url = new URL(origin);
    if (url.protocol !== "https:" || !url.hostname.endsWith(".ts.net") || url.pathname !== "/"
      || url.username || url.password || url.search || url.hash) throw new Error("Origem de sincronização inválida.");
    this.#origin = url.origin;
  }

  status() { return this.#status; }

  start() { this.#stopped = false; void this.#cycle(); }
  stop() { this.#stopped = true; if (this.#timer) clearTimeout(this.#timer); }

  async #cycle() {
    if (this.#running || this.#stopped) return;
    this.#running = true;
    try {
      const state = await readLibrarySyncState(this.statePath);
      const remote = await this.#request();
      const original = this.snapshot();
      const projection = projectLocal(original, remote.groups, state);
      const merged = mergeLibraries(state.base, projection.projected, remote.groups);
      const shared = libraryRevision(merged) === remote.revision
        ? remote : await this.#request({ revision: remote.revision, groups: merged });
      const next = materializeLocal(shared.groups, projection);
      if (libraryRevision(original) !== libraryRevision(next.local)) await this.apply(original, next.local);
      await writeLibrarySyncState(this.statePath, { base: shared.groups, groups: next.groups, accounts: next.accounts });
      this.#status = null;
    } catch (error) {
      this.#status = error instanceof Error ? error.message : "Sincronização indisponível.";
      console.warn("Sincronização da biblioteca:", this.#status);
    } finally {
      this.#running = false;
      if (!this.#stopped) {
        this.#timer = setTimeout(() => void this.#cycle(), 10_000);
        this.#timer.unref?.();
      }
    }
  }

  async #request(body?: { revision: string; groups: GameGroup[] }) {
    const response = await this.fetcher(new URL("/api/library-sync", this.#origin), {
      method: body ? "POST" : "GET", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(8000),
      ...(body ? { headers: { "content-type": "application/json" }, body: JSON.stringify(body) } : {}),
    });
    const result = await response.json() as { groups?: unknown; revision?: unknown; error?: unknown };
    if (!response.ok) throw new Error(typeof result.error === "string" ? result.error : "Servidor indisponível.");
    const groups = parseSharedLibrary(result.groups);
    if (typeof result.revision !== "string" || result.revision !== libraryRevision(groups)) {
      throw new Error("Revisão da biblioteca inválida.");
    }
    return { groups, revision: result.revision };
  }
}
