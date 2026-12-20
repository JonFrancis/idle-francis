export type PokeIdleHuntState = "hunting" | "idle" | "outside" | "disconnected" | "unknown";

export interface PokeIdleRareDrop {
  field: string;
  name: string;
  count: number;
}

export interface PokeIdleBestPokemon {
  name: string;
  shiny: boolean;
  note: number | null;
}

export interface PokeIdleSummaryPayload {
  trainerLevel: number | null;
  huntState: PokeIdleHuntState;
  statusText: string;
  sessionStartedAt: number | null;
  shiniesSeen: number;
  shiniesCaught: number;
  rareDrops: PokeIdleRareDrop[];
  bestPokemon: PokeIdleBestPokemon | null;
}

const HUNT_STATES = new Set<PokeIdleHuntState>(["hunting", "idle", "outside", "disconnected", "unknown"]);

export function sanitizePokeIdleSummary(value: unknown): PokeIdleSummaryPayload | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const input = value as Record<string, unknown>;
  const huntState = typeof input.huntState === "string" && HUNT_STATES.has(input.huntState as PokeIdleHuntState)
    ? input.huntState as PokeIdleHuntState
    : "unknown";
  const integer = (candidate: unknown, maximum = 100_000_000): number | null => {
    if (candidate == null || candidate === "") return null;
    const number = Number(candidate);
    return Number.isSafeInteger(number) && number >= 0 && number <= maximum ? number : null;
  };
  const trainerLevel = integer(input.trainerLevel, 10_000_000);
  const sessionStartedAt = integer(input.sessionStartedAt, Number.MAX_SAFE_INTEGER);
  const rareDrops = Array.isArray(input.rareDrops)
    ? input.rareDrops.slice(0, 20).flatMap((entry) => {
      if (!entry || typeof entry !== "object" || Array.isArray(entry)) return [];
      const drop = entry as Record<string, unknown>;
      const count = integer(drop.count);
      if (!count || typeof drop.name !== "string" || typeof drop.field !== "string") return [];
      return [{ field: drop.field.slice(0, 40), name: drop.name.slice(0, 80), count }];
    })
    : [];
  let bestPokemon: PokeIdleBestPokemon | null = null;
  if (input.bestPokemon && typeof input.bestPokemon === "object" && !Array.isArray(input.bestPokemon)) {
    const candidate = input.bestPokemon as Record<string, unknown>;
    if (typeof candidate.name === "string" && candidate.name.trim()) {
      const rawNote = candidate.note == null ? null : Number(candidate.note);
      bestPokemon = {
        name: candidate.name.trim().slice(0, 48),
        shiny: candidate.shiny === true,
        note: rawNote != null && Number.isFinite(rawNote) && rawNote >= 0 && rawNote <= 10
          ? Math.round(rawNote * 1000) / 1000
          : null,
      };
    }
  }

  return {
    trainerLevel,
    huntState,
    statusText: typeof input.statusText === "string" ? input.statusText.trim().slice(0, 100) : "",
    sessionStartedAt,
    shiniesSeen: integer(input.shiniesSeen) ?? 0,
    shiniesCaught: integer(input.shiniesCaught) ?? 0,
    rareDrops,
    bestPokemon,
  };
}

/** Reads the live session counters already kept by PokéIdle for its session scoreboard. */
export function pokeIdleSummaryScript(): string {
  return `(() => {
    const key = "__idleFrancisPokeIdleSummary";
    const previous = window[key];
    if (previous?.timer) window.clearInterval(previous.timer);
    const state = { busy: false, noteCatalog: null, noteByCapture: new Map(), lastPayload: "" };
    window[key] = state;

    const RARE_DROPS = {
      bossTokens: "Boss Token",
      fragChave: "Fragmento de Chave",
      fragShiny: "Fragmento de Shiny Stone",
      fragBicicleta: "Fragmento de Bicicleta",
      ossoSacrificio: "Osso do Sacrifício",
      fragMega: "Fragmento de Mega Stone",
      fragMegaShiny: "Fragmento de Mega Stone Shiny",
      tmPeca: "Peça de TM",
      tmPecaAoe: "Peça de TM AoE",
      ticketMistico: "Ticket Místico",
      ticketSafari: "Ticket Safari",
      fragOvoShiny: "Fragmento de Ovo Shiny",
    };
    const count = (value) => {
      const number = Number(value);
      return Number.isFinite(number) && number > 0 ? Math.floor(number) : 0;
    };
    const parseDuration = (value) => {
      const parts = String(value ?? "").trim().split(":").map(Number);
      if (parts.length < 2 || parts.length > 3 || parts.some((part) => !Number.isFinite(part))) return null;
      return (parts.length === 3 ? parts[0] * 3600 + parts[1] * 60 + parts[2] : parts[0] * 60 + parts[1]) * 1000;
    };
    const readObject = (storageKey) => {
      try {
        const value = JSON.parse(window.localStorage.getItem(storageKey) ?? "null");
        return value && typeof value === "object" && !Array.isArray(value) ? value : null;
      } catch { return null; }
    };
    const readArray = (storageKey) => {
      try {
        const value = JSON.parse(window.localStorage.getItem(storageKey) ?? "null");
        return Array.isArray(value) ? value : [];
      } catch { return []; }
    };
    const fetchJson = async (path) => {
      try {
        const response = await fetch(new URL(path, location.origin), { cache: "force-cache", credentials: "same-origin" });
        return response.ok ? await response.json() : null;
      } catch { return null; }
    };
    const loadNoteCatalog = () => {
      if (state.noteCatalog) return state.noteCatalog;
      state.noteCatalog = (async () => {
        try {
          const [note, lineage, outland, outlandBases, crossEvolutions, branchEvolutions, megas] = await Promise.all([
            import(new URL("/shared/nota-pokemon.mjs", location.origin).href),
            import(new URL("/shared/linhagem-nota.mjs", location.origin).href),
            import(new URL("/shared/outland.mjs", location.origin).href),
            import(new URL("/shared/herdar-base-outland.mjs", location.origin).href),
            import(new URL("/shared/evolucoes-cruzadas.mjs", location.origin).href),
            import(new URL("/shared/evolucoes-ramificadas.mjs", location.origin).href),
            import(new URL("/shared/megas.mjs", location.origin).href),
          ]);
          const [base, extra, outlandExtra, forms, audit] = await Promise.all([
            fetchJson("/assets/creatures.json"),
            fetchJson("/assets/creatures-novos.json"),
            fetchJson("/assets/creatures-outland-novos.json"),
            fetchJson("/assets/creatures-formas.json"),
            fetchJson("/assets/creatures-audit-overrides.json"),
          ]);
          if (!base || !Array.isArray(base.creatures)) return null;
          const list = [...base.creatures, ...(extra?.creatures ?? []), ...(outlandExtra?.creatures ?? []), ...(forms?.creatures ?? [])]
            .filter((species) => !outland.isEspelhoFantasmaPokeId(species?.pokeId));
          outland.aplicarRemapOutlandLista(list);
          for (const override of audit?.overrides ?? []) {
            const species = list.find((entry) => entry.pokeId === override.pokeId);
            if (!species) continue;
            for (const field of ["baseHp", "baseAtk", "baseDef", "baseSpAtk", "baseSpDef", "baseSpeed"]) {
              if (typeof override[field] === "number") species[field] = override[field];
            }
          }
          outlandBases.herdarBaseOutland(list);
          crossEvolutions.aplicarCadeiasTruncadas(list);
          crossEvolutions.normalizarEvolveLevel600(list);
          crossEvolutions.aplicarEvolucoesEntreGeracoes(list);
          branchEvolutions.alinharNivelPadraoRamificado(list);
          crossEvolutions.corrigirNiveisDeEvolucao(list);
          const byId = new Map(list.map((species) => [Number(species.pokeId), species]));
          for (const mega of megas.criarEspeciesMega(list)) {
            list.push(mega);
            byId.set(Number(mega.pokeId), mega);
          }
          lineage.anotarLinhagemDaNota(list, (id) => byId.get(Number(id)), megas.elosMegaDaNota(list));
          return { nota: note.notaMercadoDoPokemon, especies: byId };
        } catch { return null; }
      })();
      return state.noteCatalog;
    };
    const noteFor = async (capture) => {
      const fingerprint = [capture?.id, capture?.em, capture?.speciesId, capture?.quality, capture?.potencia, capture?.shiny,
        ...Object.values(capture?.ivs ?? {})].join(":");
      if (state.noteByCapture.has(fingerprint)) return state.noteByCapture.get(fingerprint);
      const catalog = await loadNoteCatalog();
      const species = catalog?.especies.get(Number(capture?.speciesId));
      const normalizedCapture = { ...capture, speciesId: Number(capture?.speciesId) };
      const note = catalog && species ? catalog.nota(normalizedCapture, catalog.especies) : null;
      const safeNote = note != null && Number.isFinite(Number(note)) ? Math.round(Number(note) * 1000) / 1000 : null;
      state.noteByCapture.set(fingerprint, safeNote);
      return safeNote;
    };
    const chooseBestCapture = async (captures, sessionStartedAt) => {
      if (!Array.isArray(captures) || sessionStartedAt == null) return null;
      const current = captures.filter((capture) => capture && Number(capture.em) >= sessionStartedAt);
      if (current.length === 0) return null;
      const scored = await Promise.all(current.map(async (capture) => ({
        capture,
        note: await noteFor(capture),
      })));
      scored.sort((left, right) => {
        if (!!left.capture.shiny !== !!right.capture.shiny) return left.capture.shiny ? -1 : 1;
        if (left.note != null || right.note != null) return (right.note ?? -1) - (left.note ?? -1);
        return Number(right.capture.em) - Number(left.capture.em);
      });
      const top = scored[0];
      if (!top?.capture?.nome || top.capture.nome === "—") return null;
      return { name: String(top.capture.nome), shiny: top.capture.shiny === true, note: top.note };
    };
    const durationFromSession = (session, clockText) => {
      const savedValue = session?.ms;
      const saved = Number(savedValue);
      return savedValue != null && Number.isFinite(saved) && saved >= 0 ? saved : parseDuration(clockText);
    };

    const publish = async () => {
      if (state.busy || window[key] !== state) return;
      state.busy = true;
      try {
        const api = window.__pokeidleHunt;
        let eu = null;
        try { eu = api?.calculo?.eu?.() ?? null; } catch { /* API da extensão pode ainda estar carregando. */ }
        const nick = String(eu?.nick ?? document.querySelector("#tr-nick")?.textContent ?? "").trim();
        const normalizedNick = nick.toLowerCase();
        const session = normalizedNick ? readObject("sessao-hunt:" + normalizedNick) : null;
        const history = normalizedNick ? readArray("capturas-hist:" + normalizedNick) : [];
        const clock = document.querySelector("#eco-placar .eco-tempo")?.textContent?.trim() ?? "";
        const sessionMs = durationFromSession(session, clock);
        const now = Date.now();
        const sessionStartedAt = sessionMs == null ? null : Math.round((now - sessionMs) / 10_000) * 10_000;
        const normalizeStatus = (value) => Array.from(String(value ?? "").normalize("NFD"))
          .filter((character) => {
            const codePoint = character.codePointAt(0) ?? 0;
            return codePoint < 0x300 || codePoint > 0x36f;
          })
          .join("").trim().toLowerCase();
        const rawState = normalizeStatus(document.querySelector("#eco-placar .eco-luz")?.dataset.estado)
          .replaceAll(" ", "").replaceAll("_", "").replaceAll("-", "");
        const gameStatusText = document.querySelector("#eco-placar .eco-estado")?.textContent?.trim() ?? "";
        const normalizedGameStatusText = normalizeStatus(gameStatusText);
        const apiHasActiveHunt = Boolean(eu?.huntSlug && !eu.noCentro && !eu.casa?.dentro
          && !eu.boss?.arena && !eu.mistico && !eu.safari?.dentro && !eu.torre);
        const statusReportsNoXp = ["sem xp", "sem ganho", "sem ganhar", "sem progresso", "sem experiencia", "parado", "parada", "pausado", "pausada"]
          .some((signal) => normalizedGameStatusText.includes(signal));
        const isDisconnected = ["caindo", "disconnected", "offline"].includes(rawState);
        const isOutside = ["fora", "outside", "semhunt", "nohunt", "semcaca", "nocaca"].includes(rawState);
        const isIdle = ["parado", "parada", "pausado", "pausada", "idle", "paused"].includes(rawState)
          || (apiHasActiveHunt && statusReportsNoXp);
        const isHunting = ["cacando", "hunting", "ativo", "active"].includes(rawState);
        // The scoreboard's data-estado can be absent or use a different label. When the game API
        // still identifies an active hunt, use that signal unless the scoreboard explicitly says
        // that XP has stopped.
        const huntState = isDisconnected ? "disconnected"
          : isOutside ? "outside"
            : isIdle ? "idle"
              : isHunting || apiHasActiveHunt ? "hunting"
                : eu ? "outside" : "unknown";
        const statusText = huntState === "hunting" ? "Caçando"
          : huntState === "idle" ? gameStatusText || "Parado; sem ganho recente de XP"
            : huntState === "disconnected" ? gameStatusText || "Conexão do jogo indisponível"
              : huntState === "outside" ? "Sem Hunt" : "Verificando Hunt…";
        const trainerLevelText = document.querySelector("#tr-level")?.textContent?.trim() ?? "";
        const trainerLevelMatch = trainerLevelText.match(/\d+/);
        const trainerLevelRaw = Number(trainerLevelMatch?.[0] ?? eu?.level);
        const trainerLevel = Number.isSafeInteger(trainerLevelRaw) && trainerLevelRaw >= 0 ? trainerLevelRaw : null;
        const readSessionCount = (field) => count(session?.[field]
          ?? document.querySelector('#eco-achados [data-campo="' + field + '"] b')?.textContent);
        const rareDrops = Object.entries(RARE_DROPS).flatMap(([field, fallbackName]) => {
          const amount = count(session?.[field]
            ?? document.querySelector('#eco-achados [data-campo="' + field + '"] b')?.textContent);
          if (amount < 1) return [];
          const slot = document.querySelector('#eco-achados [data-campo="' + field + '"]');
          const localizedName = slot?.getAttribute("title") || slot?.querySelector("small")?.textContent?.trim();
          return [{ field, name: localizedName || fallbackName, count: amount }];
        });
        const bestPokemon = await chooseBestCapture(history, sessionStartedAt);
        const payload = {
          trainerLevel,
          huntState,
          statusText,
          sessionStartedAt,
          shiniesSeen: readSessionCount("shiniesVistos"),
          shiniesCaught: readSessionCount("shinies"),
          rareDrops,
          bestPokemon,
        };
        const bridge = window.idleFrancisPokeIdleAutomation;
        if (bridge?.reportSummary) bridge.reportSummary(payload);
      } catch { /* Não interrompe a sessão do jogo se a leitura do resumo falhar. */ }
      finally { state.busy = false; }
    };

    void publish();
    state.timer = window.setInterval(() => { void publish(); }, 5000);
    return true;
  })()`;
}
