export type PokeIdleHuntState = "hunting" | "idle" | "outside" | "disconnected" | "unknown";

export interface PokeIdleRareDrop {
  field: string;
  name: string;
  count: number;
  icon: string | null;
}

export interface PokeIdleBestPokemon {
  name: string;
  shiny: boolean;
  note: number | null;
}

export interface PokeIdleHuntPokemon {
  name: string;
  sprite: string | null;
}

export interface PokeIdleSummaryPayload {
  trainerLevel: number | null;
  ultraBalls: number;
  goldenPotions: number;
  huntState: PokeIdleHuntState;
  statusText: string;
  activePokemon: PokeIdleHuntPokemon | null;
  sessionStartedAt: number | null;
  shiniesSeen: number;
  shiniesCaught: number;
  rareDrops: PokeIdleRareDrop[];
  bestPokemon: PokeIdleBestPokemon | null;
  voteAvailable?: boolean | null;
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
      let icon: string | null = null;
      if (typeof drop.icon === "string") {
        if (drop.icon.length <= 8_000 && /^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(drop.icon)) {
          icon = drop.icon;
        } else if (drop.icon.length <= 2_048) {
          try {
            const iconUrl = new URL(drop.icon);
            const host = iconUrl.hostname.toLowerCase();
            if (iconUrl.protocol === "https:"
              && (host === "pokeidle.io" || host.endsWith(".pokeidle.io"))
              && iconUrl.pathname.startsWith("/assets/")) icon = iconUrl.href;
          } catch { /* O ícone permanece opcional se a origem não for válida. */ }
        }
      }
      return [{ field: drop.field.slice(0, 40), name: drop.name.slice(0, 80), count, icon }];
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
  let activePokemon: PokeIdleHuntPokemon | null = null;
  if (input.activePokemon && typeof input.activePokemon === "object" && !Array.isArray(input.activePokemon)) {
    const candidate = input.activePokemon as Record<string, unknown>;
    if (typeof candidate.name === "string" && candidate.name.trim()) {
      const sprite = typeof candidate.sprite === "string"
        && candidate.sprite.length <= 40_000
        && /^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(candidate.sprite)
        ? candidate.sprite
        : null;
      activePokemon = { name: candidate.name.trim().slice(0, 48), sprite };
    }
  }

  return {
    trainerLevel,
    ultraBalls: integer(input.ultraBalls) ?? 0,
    goldenPotions: integer(input.goldenPotions) ?? 0,
    huntState,
    statusText: typeof input.statusText === "string" ? input.statusText.trim().slice(0, 100) : "",
    activePokemon,
    sessionStartedAt,
    shiniesSeen: integer(input.shiniesSeen) ?? 0,
    shiniesCaught: integer(input.shiniesCaught) ?? 0,
    rareDrops,
    bestPokemon,
    ...(typeof input.voteAvailable === "boolean" ? { voteAvailable: input.voteAvailable } : {}),
  };
}

/** Reads the live session counters already kept by PokéIdle for its session scoreboard. */
export function pokeIdleSummaryScript(includeVoteStatus = false): string {
  return `(() => {
    const includeVoteStatus = ${JSON.stringify(includeVoteStatus)};
    const key = "__idleFrancisPokeIdleSummary";
    const ULTRA_BALL_ID = 4;
    const GOLDEN_POTION_ID = 70070;
    const previous = window[key];
    if (previous?.timer) window.clearInterval(previous.timer);
    previous?.unsubscribeWelcome?.();
    const state = {
      busy: false, noteCatalog: null, noteByCapture: new Map(), lastPayload: "",
      welcome: null, unsubscribeWelcome: null, gameCatalog: null, gameCatalogPromise: null, gameCatalogAttempted: false,
      sprites: new Map(), spriteRequests: new Set(), dropIcons: new Map(),
      voteActive: null, voteAvailableAt: null, voteRetryAt: 0, votePromise: null,
    };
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
    const refreshVoteAvailability = () => {
      const now = Date.now();
      if (state.votePromise || now < state.voteRetryAt) return;
      state.voteRetryAt = now + 5 * 60_000;
      let session;
      try { session = JSON.parse(window.localStorage.getItem("sessao") ?? "null"); } catch { session = null; }
      if (!session?.nick || !session?.token) {
        state.voteActive = null;
        state.voteAvailableAt = null;
        return;
      }
      state.votePromise = fetch(new URL("/idlehub/me", location.origin), {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token: session.token }),
        cache: "no-store", credentials: "same-origin",
      }).then((response) => {
        if (!response.ok) throw new Error("Vote status unavailable");
        return response.json();
      }).then((vote) => {
        if (!vote || typeof vote.ativo !== "boolean") throw new Error("Vote status invalid");
        state.voteActive = vote.ativo;
        const waitMs = Number(vote.esperaMs);
        state.voteAvailableAt = vote.ativo && Number.isFinite(waitMs) && waitMs >= 0 && waitMs <= 7 * 24 * 60 * 60_000
          ? Date.now() + waitMs
          : null;
      }).catch(() => {
        state.voteRetryAt = Date.now() + 30_000;
      }).finally(() => { state.votePromise = null; });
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
    const watchWelcome = (api) => {
      if (state.unsubscribeWelcome || typeof api?.on !== "function") return;
      state.unsubscribeWelcome = api.on("welcome", (message) => {
        state.welcome = message;
        if (!state.gameCatalog) state.gameCatalogAttempted = false;
        state.lastPayload = "";
      });
    };
    const loadGameCatalog = (api) => {
      if (state.gameCatalog || state.gameCatalogPromise || state.gameCatalogAttempted || typeof api?.carregarJogo !== "function") return;
      state.gameCatalogAttempted = true;
      try {
        state.gameCatalogPromise = Promise.resolve(api.carregarJogo())
          .then((catalog) => {
            state.gameCatalog = catalog;
            state.lastPayload = "";
            void publish();
          })
          .catch(() => { state.gameCatalogPromise = null; });
      } catch { state.gameCatalogPromise = null; }
    };
    const huntPokemonFor = (api, eu) => {
      const isHuntingLocation = Boolean(eu?.huntSlug && !eu.noCentro && !eu.casa?.dentro
        && !eu.boss?.arena && !eu.mistico && !eu.safari?.dentro && !eu.torre);
      const slug = isHuntingLocation ? String(eu.huntSlug) : "";
      if (!slug || !Array.isArray(state.welcome?.hunts)) return null;
      watchWelcome(api);
      loadGameCatalog(api);
      const hunt = state.welcome.hunts.find((candidate) => candidate?.slug === slug);
      const primarySpecies = Array.isArray(hunt?.especies)
        ? hunt.especies.reduce((best, candidate) => !best || Number(candidate?.pontos) > Number(best.pontos) ? candidate : best, null)
        : null;
      const speciesId = Number(primarySpecies?.pokeId);
      const species = Number.isSafeInteger(speciesId) ? state.gameCatalog?.especies?.get(speciesId) : null;
      const name = String(hunt?.nome ?? species?.name ?? "").trim();
      if (!name) return null;
      const looktype = Number(species?.looktype);
      return { name, looktype: Number.isSafeInteger(looktype) && looktype > 0 ? looktype : null };
    };
    const loadHuntSprite = async (looktype) => {
      try {
        const response = await fetch(new URL("/tracker/api/sprites?lt=" + encodeURIComponent(String(looktype)), location.origin), {
          cache: "force-cache", credentials: "same-origin",
        });
        if (!response.ok) return null;
        const result = await response.json();
        const sprite = result?.retratos?.[looktype];
        const x = Number(sprite?.x), y = Number(sprite?.y), width = Number(sprite?.w), height = Number(sprite?.h);
        if (!sprite?.img || ![x, y, width, height].every(Number.isSafeInteger)
          || x < 0 || y < 0 || width < 1 || height < 1 || width > 512 || height > 512) return null;
        const imageUrl = new URL(sprite.img, location.origin);
        if (imageUrl.origin !== location.origin) return null;
        const image = new Image();
        image.src = imageUrl.href;
        await image.decode();
        if (x + width > image.naturalWidth || y + height > image.naturalHeight) return null;
        const source = document.createElement("canvas");
        source.width = width;
        source.height = height;
        const sourceContext = source.getContext("2d", { willReadFrequently: true });
        if (!sourceContext) return null;
        sourceContext.drawImage(image, x, y, width, height, 0, 0, width, height);
        const pixels = sourceContext.getImageData(0, 0, width, height).data;
        let left = width, top = height, right = -1, bottom = -1;
        for (let py = 0; py < height; py++) for (let px = 0; px < width; px++) {
          if (pixels[(py * width + px) * 4 + 3] <= 16) continue;
          left = Math.min(left, px); right = Math.max(right, px);
          top = Math.min(top, py); bottom = Math.max(bottom, py);
        }
        if (right < left || bottom < top) return null;
        const cropWidth = right - left + 1, cropHeight = bottom - top + 1;
        const output = document.createElement("canvas");
        output.width = output.height = 48;
        const outputContext = output.getContext("2d");
        if (!outputContext) return null;
        const scale = 42 / Math.max(cropWidth, cropHeight);
        outputContext.imageSmoothingEnabled = false;
        outputContext.drawImage(source, left, top, cropWidth, cropHeight,
          (48 - cropWidth * scale) / 2, (48 - cropHeight * scale) / 2, cropWidth * scale, cropHeight * scale);
        const dataUrl = output.toDataURL("image/png");
        return dataUrl.length <= 40_000 ? dataUrl : null;
      } catch { return null; }
    };
    const requestHuntSprite = (looktype) => {
      if (state.sprites.has(looktype) || state.spriteRequests.has(looktype)) return;
      state.spriteRequests.add(looktype);
      void loadHuntSprite(looktype).then((sprite) => {
        state.spriteRequests.delete(looktype);
        if (!sprite) return;
        state.sprites.set(looktype, sprite);
        state.lastPayload = "";
        void publish();
      });
    };
    const rememberRareDropIcon = (field, source) => {
      if (!source || state.dropIcons.has(field)) return;
      try {
        const iconUrl = new URL(source, location.origin);
        const host = iconUrl.hostname.toLowerCase();
        if (iconUrl.protocol === "https:"
          && (host === "pokeidle.io" || host.endsWith(".pokeidle.io"))
          && iconUrl.pathname.startsWith("/assets/")) state.dropIcons.set(field, iconUrl.href);
      } catch { /* O ícone permanece opcional se a origem não for válida. */ }
    };
    const rareDropIconSource = (slot) => {
      if (!slot) return "";
      const image = slot.querySelector(".eco-slot-ico img, [data-eco-item] img, img");
      if (image?.currentSrc || image?.src) return image.currentSrc || image.src;
      for (const element of [slot, ...slot.querySelectorAll("*")]) {
        const match = getComputedStyle(element).backgroundImage.match(/url\(["']?(.*?)["']?\)/i);
        if (match?.[1]) return match[1];
      }
      return "";
    };

    const publish = async () => {
      if (state.busy || window[key] !== state) return;
      state.busy = true;
      try {
        if (includeVoteStatus) refreshVoteAvailability();
        const api = window.__pokeidleHunt;
        let eu = null;
        try { eu = api?.calculo?.eu?.() ?? null; } catch { /* API da extensão pode ainda estar carregando. */ }
        watchWelcome(api);
        const apiHasActiveHunt = Boolean(eu?.huntSlug && !eu.noCentro && !eu.casa?.dentro
          && !eu.boss?.arena && !eu.mistico && !eu.safari?.dentro && !eu.torre);
        const huntPokemon = huntPokemonFor(api, eu);
        if (huntPokemon?.looktype) requestHuntSprite(huntPokemon.looktype);
        const activePokemon = huntPokemon
          ? { name: huntPokemon.name, sprite: huntPokemon.looktype ? state.sprites.get(huntPokemon.looktype) ?? null : null }
          : null;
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
        const ultraBalls = count(eu?.balls?.[ULTRA_BALL_ID]);
        const goldenPotions = count(eu?.items?.[GOLDEN_POTION_ID]);
        const readSessionCount = (field) => count(session?.[field]
          ?? document.querySelector('#eco-achados [data-campo="' + field + '"] b')?.textContent);
        const rareDrops = Object.entries(RARE_DROPS).flatMap(([field, fallbackName]) => {
          const amount = count(session?.[field]
            ?? document.querySelector('#eco-achados [data-campo="' + field + '"] b')?.textContent);
          if (amount < 1) return [];
          const slot = document.querySelector('#eco-achados [data-campo="' + field + '"]');
          rememberRareDropIcon(field, rareDropIconSource(slot));
          const localizedName = slot?.getAttribute("title") || slot?.querySelector("small")?.textContent?.trim();
          return [{ field, name: localizedName || fallbackName, count: amount, icon: state.dropIcons.get(field) ?? null }];
        });
        const bestPokemon = await chooseBestCapture(history, sessionStartedAt);
        const payload = {
          trainerLevel,
          ultraBalls,
          goldenPotions,
          huntState,
          statusText,
          activePokemon,
          sessionStartedAt,
          shiniesSeen: readSessionCount("shiniesVistos"),
          shiniesCaught: readSessionCount("shinies"),
          rareDrops,
          bestPokemon,
          ...(includeVoteStatus ? {
            voteAvailable: state.voteActive === true && state.voteAvailableAt !== null && Date.now() >= state.voteAvailableAt,
          } : {}),
        };
        const bridge = window.idleFrancisPokeIdleAutomation;
        const serialized = JSON.stringify(payload);
        if (bridge?.reportSummary && (includeVoteStatus || serialized !== state.lastPayload)) {
          state.lastPayload = serialized;
          bridge.reportSummary(payload);
        }
      } catch { /* Não interrompe a sessão do jogo se a leitura do resumo falhar. */ }
      finally { state.busy = false; }
    };

    void publish();
    state.timer = window.setInterval(() => { void publish(); }, 5000);
    return true;
  })()`;
}
