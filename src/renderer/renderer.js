const byId = (id) => document.getElementById(id);
const groupList = byId("group-list");
const homeScreen = byId("home-screen");
const shell = document.querySelector(".shell");
const gameView = byId("game-view");
const groupDialog = byId("group-dialog");
const accountDialog = byId("account-dialog");
const messageDialog = byId("message-dialog");

let groups = [];
let sessions = [];
let selectedGroupId = null;
let selectedAccountId = null;
let editingGroupId = null;
let editingAccountId = null;
let accountDialogGroupId = null;
let globalEconomy = true;
let hostControlStatus = null;
let extensions = [];
let extensionSessions = [];
let settingsOpen = false;
let settingsTab = "general";
let extensionGroupId = null;
let gameSearchQuery = "";
const ROTOM_SNIPER_EXTENSION_ID = "olccbpdjdkbfgondiiaicmlifhbcggmk";
const HOME_SPRITES = {
  pokeball: `<svg class="w-10 h-10 pixel-art" viewBox="0 0 16 16" fill="none" aria-hidden="true"><rect x="5" y="1" width="6" height="2" fill="#130A14"/><rect x="3" y="3" width="10" height="2" fill="#D94862"/><rect x="2" y="5" width="12" height="2" fill="#D94862"/><rect x="5" y="4" width="2" height="1" fill="#F8A5B4"/><rect x="2" y="7" width="12" height="2" fill="#130A14"/><rect x="6" y="6" width="4" height="4" fill="#130A14"/><rect x="7" y="7" width="2" height="2" fill="#F0C05A"/><rect x="2" y="9" width="12" height="2" fill="#E8DCE7"/><rect x="3" y="11" width="10" height="2" fill="#C9B3C7"/><rect x="5" y="13" width="6" height="2" fill="#130A14"/></svg>`,
  ship: `<svg class="w-10 h-10 pixel-art" viewBox="0 0 16 16" fill="none" aria-hidden="true"><rect x="7" y="1" width="2" height="9" fill="#B87A4B"/><rect x="9" y="2" width="4" height="3" fill="#D94862"/><rect x="4" y="4" width="3" height="5" fill="#F6EEF5"/><rect x="9" y="5" width="3" height="4" fill="#E2D2E0"/><rect x="2" y="10" width="12" height="2" fill="#8C5230"/><rect x="3" y="12" width="10" height="2" fill="#63351C"/><rect x="1" y="14" width="14" height="1" fill="#38BDF8"/></svg>`,
  sword: `<svg class="w-10 h-10 pixel-art" viewBox="0 0 16 16" fill="none" aria-hidden="true"><rect x="11" y="2" width="3" height="3" fill="#E2E8F0"/><rect x="9" y="4" width="3" height="3" fill="#CBD5E1"/><rect x="7" y="6" width="3" height="3" fill="#94A3B8"/><rect x="5" y="8" width="3" height="3" fill="#F0C05A"/><rect x="3" y="7" width="2" height="2" fill="#F0C05A"/><rect x="7" y="11" width="2" height="2" fill="#F0C05A"/><rect x="3" y="11" width="3" height="3" fill="#8C5230"/><rect x="2" y="12" width="2" height="2" fill="#D94862"/></svg>`,
  gem: `<svg class="w-10 h-10 pixel-art" viewBox="0 0 16 16" fill="none" aria-hidden="true"><rect x="5" y="2" width="6" height="2" fill="#F0C05A"/><rect x="3" y="4" width="10" height="3" fill="#A8467A"/><rect x="5" y="4" width="3" height="2" fill="#F8BBD0"/><rect x="2" y="7" width="12" height="2" fill="#83295F"/><rect x="4" y="9" width="8" height="3" fill="#6D214F"/><rect x="6" y="12" width="4" height="2" fill="#47223F"/></svg>`,
};
let lastViewLayout = "";
let lastRenderedState = "";
let latestRefresh = 0;

function updateGameViewLayout() {
  const viewport = document.querySelector(".game-viewport");
  const rect = viewport.getBoundingClientRect();
  const occluded = gameView.hidden || Boolean(document.querySelector("dialog[open]")) || rect.bottom <= 0 || rect.top >= window.innerHeight;
  const bounds = { x: Math.max(0, Math.round(rect.left)), y: Math.max(0, Math.round(rect.top)), width: Math.max(1, Math.round(rect.width)), height: Math.max(1, Math.round(rect.height)) };
  const layout = JSON.stringify([bounds, occluded]);
  if (layout !== lastViewLayout) {
    lastViewLayout = layout;
    void window.idleFrancis.updateGameViewLayout(bounds, occluded).catch(() => {});
  }
}

new ResizeObserver(updateGameViewLayout).observe(document.querySelector(".game-viewport"));
new MutationObserver(() => requestAnimationFrame(updateGameViewLayout)).observe(document.body, { subtree: true, attributes: true, attributeFilter: ["open", "hidden"] });
window.addEventListener("resize", updateGameViewLayout);
window.addEventListener("scroll", updateGameViewLayout, true);

function showError(message) {
  byId("message-text").textContent = message instanceof Error ? message.message : String(message);
  messageDialog.showModal();
}

function hostLabel(host) {
  return host === "windows" ? "Windows" : "Ubuntu";
}

function renderHostControl() {
  const summary = byId("host-control-summary");
  const note = byId("host-control-note");
  const status = hostControlStatus;
  if (!status?.connected || !status.activeHost) {
    summary.textContent = "Sem conexão com o controle privado do Ubuntu.";
    note.textContent = status?.error || "Os jogos não serão abertos até o controle responder.";
  } else if (status.phase === "stopping" && status.transition) {
    summary.textContent = status.transition.gameKey
      ? `Parando este jogo no ${hostLabel(status.transition.fromHost)}…`
      : `Parando os jogos no ${hostLabel(status.transition.fromHost)}…`;
    note.textContent = status.hosts[status.transition.fromHost]
      ? "O destino só abre este jogo depois da confirmação de parada."
      : `Aguardando o ${hostLabel(status.transition.fromHost)} confirmar a parada; nenhum jogo será iniciado no destino.`;
  } else if (status.phase === "starting" && status.transition) {
    summary.textContent = `Abrindo este jogo no ${hostLabel(status.transition.toHost)}…`;
    note.textContent = status.hosts[status.transition.toHost]
      ? "O jogo selecionado está sendo aberto depois da parada na origem."
      : `Aguardando o Idle Francis no ${hostLabel(status.transition.toHost)} conectar; este jogo permanece parado.`;
  } else {
    const allUbuntu = status.allGamesOnHost?.ubuntu ?? status.activeHost === "ubuntu";
    const allWindows = status.allGamesOnHost?.windows ?? status.activeHost === "windows";
    summary.textContent = allUbuntu || allWindows
      ? `Todos os jogos estão no ${hostLabel(allWindows ? "windows" : "ubuntu")}.`
      : "Os jogos estão distribuídos entre Windows e Ubuntu.";
    note.textContent = "Use os controles de cada jogo para movê-lo sozinho; os botões abaixo movem todos.";
  }

  for (const button of document.querySelectorAll("[data-host-target]")) {
    const target = button.dataset.hostTarget;
    const selected = status?.allGamesOnHost?.[target] ?? target === status?.activeHost;
    button.disabled = !status?.connected || status.phase !== "active" || selected;
    button.setAttribute("aria-pressed", String(selected));
  }
}

function formatMemoryMiB(value) {
  if (!Number.isFinite(value)) return "indisponível";
  if (value < 1024) return `${Math.round(value)} MiB`;
  return `${(value / 1024).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} GiB`;
}

function renderGroups() {
  groupList.replaceChildren();
  const runningAccounts = new Set(sessions.filter((session) => session.status === "running").map((session) => session.accountId));
  for (const group of groups) {
    const runningCount = group.accounts.filter((account) => runningAccounts.has(account.id)).length;
    const button = document.createElement("button");
    button.type = "button";
    button.className = `group-item${group.id === selectedGroupId ? " selected" : ""}`;
    button.dataset.groupId = group.id;
    button.setAttribute("aria-label", `${group.name}: ${runningCount} de ${group.accounts.length} contas rodando, ${formatMemoryMiB(group.memoryMiB)} de RAM`);
    button.title = `${runningCount} de ${group.accounts.length} contas com a página aberta. RAM residente somada dos renderizadores dessas contas; memória compartilhada do Chromium pode aparecer em mais de um processo.`;
    const icon = document.createElement("span");
    icon.className = `group-icon${runningCount > 0 ? " has-running" : ""}`;
    icon.textContent = group.name.slice(0, 1).toUpperCase();
    const label = document.createElement("span");
    label.className = "group-label";
    label.textContent = group.name;
    const count = document.createElement("span");
    count.className = `group-count${runningCount > 0 ? " running" : ""}`;
    count.textContent = `${group.accounts.length === 0 ? "0 contas" : `${runningCount}/${group.accounts.length} rodando`} · ${formatMemoryMiB(group.memoryMiB)} RAM`;
    const details = document.createElement("span");
    details.className = "group-details";
    details.append(label, count);
    button.append(icon, details);
    groupList.append(button);
  }
}

function openGameGroup(group) {
  return runAction(async () => {
    selectedGroupId = group.id;
    settingsOpen = false;
    selectedAccountId = await window.idleFrancis.selectGroup(group.id) ?? group.accounts[0]?.id ?? null;
    render();
  });
}

function escapeHtml(value) {
  return String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}

function homeGameMode(group) {
  if (group.integration?.id === "grand-line-idleverse") return "Modo Light";
  if (group.integration?.id !== "pokeidle") return "Modo padrão";
  const labels = { scene: "Cena", optimized: "Otimizado", economy: "Economia", ultra: "Ultra Economia" };
  const modes = new Set(group.accounts.map((account) => account.backgroundMode).filter((mode) => labels[mode]));
  if (modes.size > 1) return "Modos variados";
  const [mode] = modes;
  return mode ? `Modo ${labels[mode]}` : "Modo padrão";
}

function homeGameSprite(group) {
  if (group.integration?.id === "pokeidle") return HOME_SPRITES.pokeball;
  if (group.integration?.id === "grand-line-idleverse") return HOME_SPRITES.ship;
  if (group.integration?.id === "valor-idle") return HOME_SPRITES.gem;
  return HOME_SPRITES.sword;
}

function pokeIdleSummaryStatus(session) {
  if (session?.status === "failed") return "disconnected";
  if (session?.status === "starting" || session?.status === "stopping") return "unknown";
  if (session?.status !== "running") return "stopped";
  const state = session.pokeIdleSummary?.huntState;
  return state === "hunting" || state === "idle" || state === "outside" || state === "disconnected"
    ? state
    : "unknown";
}

function grandLineSummaryStatus(session) {
  if (!session || session.status === "stopped") return "stopped";
  if (session?.status !== "running") return "unknown";
  const state = session.grandLineSummary?.huntState;
  return state === "hunting" || state === "idle" ? state : "unknown";
}

function formatPokeIdleHuntDuration(summary, state, now = Date.now()) {
  if (state !== "hunting" || !Number.isSafeInteger(summary?.sessionStartedAt) || summary.sessionStartedAt < 0) return "";
  const minutes = Math.floor(Math.max(0, now - summary.sessionStartedAt) / 60_000);
  return `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, "0")}min`;
}

function renderPokeIdleAccountName(accountName, summary) {
  const level = Number.isSafeInteger(summary?.trainerLevel)
    ? `<span class="pokeidle-account-level">Nv. ${summary.trainerLevel}</span>` : "";
  return `<span class="text-xs font-semibold text-[#F6EEF5] truncate">${escapeHtml(accountName)}</span>${level}`;
}

function renderPokeIdleAccountSummary(summary, state, autoHuntMode = "xp") {
  if (!summary) {
    const placeholder = state === "stopped" ? "Sessão parada"
      : state === "disconnected" ? "Falha ao abrir"
        : "Lendo dados da Hunt…";
    const huntIndicator = state === "hunting" ? "active" : "inactive";
    return `<div class="pokeidle-summary"><div class="pokeidle-summary-line pokeidle-summary-huntline">
      <span class="pokeidle-hunt-indicator ${huntIndicator}" aria-hidden="true"></span>
      <span class="pokeidle-hunt-fallback">${escapeHtml(placeholder)}</span>
    </div></div>`;
  }
  const isOutlandHunt = autoHuntMode === "outland";
  const ultraBalls = Number.isSafeInteger(summary.ultraBalls) && summary.ultraBalls >= 0 ? summary.ultraBalls : 0;
  const goldenPotions = Number.isSafeInteger(summary.goldenPotions) && summary.goldenPotions >= 0 ? summary.goldenPotions : 0;
  const statusText = state === "hunting" ? "Caçando"
    : state === "idle" ? summary.statusText || "Sem ganho recente de XP"
      : state === "outside" ? "Sem Hunt"
        : state === "disconnected" ? summary.statusText || "Jogo sem conexão"
          : state === "stopped" ? "Sessão parada"
            : summary.statusText || "Verificando Hunt…";
  const huntIndicator = state === "hunting" ? "active" : "inactive";
  const activePokemon = summary.activePokemon?.name
    ? `<span class="pokeidle-active-pokemon" title="${escapeHtml(summary.activePokemon.name)}">
        ${summary.activePokemon.sprite ? `<img src="${escapeHtml(summary.activePokemon.sprite)}" alt="" />` : ""}
        <span>${escapeHtml(summary.activePokemon.name)}</span>
      </span>`
    : "";
  const huntIndicatorMarkup = activePokemon
    ? `<span class="pokeidle-hunt-indicator ${huntIndicator}" role="img" aria-label="${escapeHtml(statusText)}" title="${escapeHtml(statusText)}"></span>`
    : `<span class="pokeidle-hunt-indicator ${huntIndicator}" aria-hidden="true"></span>`;
  const huntDuration = formatPokeIdleHuntDuration(summary, state);
  const hasLowInventory = ultraBalls < 1_000 || goldenPotions < 1_000;
  const best = summary.bestPokemon
    ? `${summary.bestPokemon.shiny ? "✦ " : ""}${escapeHtml(summary.bestPokemon.name)}${summary.bestPokemon.note == null ? "" : ` · ${summary.bestPokemon.note.toLocaleString("pt-BR", { maximumFractionDigits: 3 })}`}`
    : "";
  const rareDrops = Array.isArray(summary.rareDrops) && summary.rareDrops.length > 0
    ? summary.rareDrops.map((drop) => `<span class="pokeidle-rare-drop" title="${escapeHtml(drop.name)}">
        ${drop.icon ? `<img src="${escapeHtml(drop.icon)}" alt="" />` : ""}
        <span>${drop.count}× ${escapeHtml(drop.name)}</span>
      </span>`).join("")
    : "<span>nenhum drop raro</span>";
  return `<div class="pokeidle-summary" title="${escapeHtml(statusText)}">
    <div class="pokeidle-summary-line pokeidle-summary-huntline">
      ${huntIndicatorMarkup}
      ${activePokemon || `<span class="pokeidle-hunt-fallback">${escapeHtml(statusText)}</span>`}${huntDuration ? `<span class="pokeidle-hunt-duration">· ${huntDuration}</span>` : ""}
    </div>
    <span class="pokeidle-summary-line pokeidle-inventory-line${hasLowInventory ? " low-stock" : ""}"${hasLowInventory ? " title=\"Estoque abaixo de 1.000; compre mais.\"" : ""}>Pokébolas: ${ultraBalls} · Poções: ${goldenPotions}</span>
    ${isOutlandHunt ? "" : `<span class="pokeidle-summary-line">Shiny: ${summary.shiniesSeen}/${summary.shiniesCaught}</span>`}
    ${best ? `<span class="pokeidle-summary-line">${best}</span>` : ""}
    ${isOutlandHunt ? `<div class="pokeidle-summary-line pokeidle-rare-drops"><span class="pokeidle-rare-drops-label">Drops raros:</span>${rareDrops}</div>` : ""}
  </div>`;
}

function renderGrandLineAccountSummary(summary, state) {
  const level = Number.isSafeInteger(summary?.accountLevel) ? summary.accountLevel : "—";
  const status = state === "hunting" ? "Caçando"
    : state === "idle" || state === "stopped" ? "Sem Hunt"
      : "Verificando";
  const missions = Array.isArray(summary?.missions) ? summary.missions.slice(0, 20) : [];
  const allMissionsClaimed = missions.length > 0 && missions.every((mission) => mission?.done === true && mission?.rewardCollected === true);
  const missionLines = allMissionsClaimed
    ? '<span class="grandline-summary-missions-complete">Todas as missões estão completas.</span>'
    : missions.length > 0
    ? missions.map((mission) => {
      const label = typeof mission?.label === "string" ? mission.label : "Missão sem nome";
      const completed = mission?.done === true;
      const current = !completed && Number.isSafeInteger(mission?.current) && mission.current >= 0 ? mission.current : null;
      const target = !completed && Number.isSafeInteger(mission?.target) && mission.target >= 0 ? mission.target : null;
      const progress = current !== null && target !== null ? `${current}/${target}`
        : current !== null ? `${current}/?`
          : target !== null ? `?/${target}` : "Progresso desconhecido";
      const missionStatus = mission?.done === false ? "Em andamento" : "Status desconhecido";
      const doneClass = mission?.done === true ? "mission-done" : mission?.done === false ? "mission-progress" : "mission-unknown";
      const completionIndicator = '<span class="mission-complete-indicator" role="img" aria-label="Missão concluída">✓</span>';
      const rewardAlert = mission?.rewardCollected === false
        ? '<span class="mission-reward-indicator" role="img" aria-label="Recompensa pendente">!</span>' : "";
      const details = completed
        ? `<span class="grandline-summary-mission-icons">${completionIndicator}${rewardAlert}</span>`
        : `: ${progress} · ${missionStatus}`;
      return `<span class="grandline-summary-mission ${doneClass}"><strong>${escapeHtml(label)}</strong>${details}</span>`;
    }).join("")
    : `<span class="grandline-summary-missions-empty">Missões não observadas</span>`;
  return `<div class="grandline-summary"><span class="grandline-summary-line">Nv. ${level} · ${status}</span>${missionLines}</div>`;
}

function renderValorIdleAccountSummary(summary, state, valorIdleStatus) {
  if (!summary) {
    const placeholder = state === "stopped" ? "Sessão parada"
      : state === "failed" ? "Falha ao abrir"
        : valorIdleStatus === "login-required" ? "Faça login no Valor Idle para carregar o resumo"
          : "Lendo dados do Valor Idle…";
    return `<div class="valoridle-summary"><span class="valoridle-summary-line">${placeholder}</span></div>`;
  }
  const heroes = Array.isArray(summary.heroes) ? summary.heroes : [];
  const chestNames = { branco: "Branco", azul: "Azul", dourado: "Dourado", vermelho: "Vermelho", masmorra: "Masmorra" };
  const chestShortNames = { branco: "Br", azul: "Az", dourado: "Do", vermelho: "Ve", masmorra: "Ma" };
  const chestItems = Array.isArray(summary.chests) ? summary.chests.map((chest) => {
    const name = chestNames[chest.type] || "Baú";
    const count = Number.isSafeInteger(chest.count) && chest.count >= 0 ? chest.count : "—";
    const image = typeof chest.imageUrl === "string" && chest.imageUrl
      ? `<img src="${escapeHtml(chest.imageUrl)}" alt="" aria-hidden="true" />`
      : `<span class="valoridle-chest-fallback" aria-hidden="true">${chestShortNames[chest.type] || "B"}</span>`;
    return `<span class="valoridle-chest" title="${name}: ${count}" aria-label="${name}: ${count}">${image}<span>${count}</span></span>`;
  }).join("") : "";
  const heroLines = heroes.length
    ? heroes.map((hero) => {
      const image = typeof hero.imageUrl === "string" && hero.imageUrl
        ? `<img src="${escapeHtml(hero.imageUrl)}" alt="" aria-hidden="true" />`
        : "";
      const level = Number.isSafeInteger(hero.level) ? hero.level : "—";
      return `<span class="valoridle-hero-line">${image}<span class="valoridle-hero-name">${escapeHtml(hero.name)}</span><span class="valoridle-hero-level">Nv. ${level}</span></span>`;
    }).join("")
    : `<span class="valoridle-hero-line">Equipe não informada</span>`;
  return `<div class="valoridle-summary">
    <div class="valoridle-chest-row" aria-label="Baús"><span class="sr-only">Baús</span>${chestItems}</div>
    <div class="valoridle-heroes">${heroLines}</div>
  </div>`;
}

function renderHome() {
  const gameList = byId("gameList");
  const searchInput = byId("gameSearchInput");
  if (searchInput.value !== gameSearchQuery) searchInput.value = gameSearchQuery;

  const runningSessions = sessions.filter((session) => session.status === "running");
  byId("runningCount").textContent = String(runningSessions.length);

  const hasCompleteMemory = groups.every((group) => Number.isFinite(group.memoryMiB));
  const totalMemoryMiB = groups.reduce((sum, group) => sum + (Number.isFinite(group.memoryMiB) ? group.memoryMiB : 0), 0);
  byId("totalRamReadout").textContent = hasCompleteMemory ? formatMemoryMiB(totalMemoryMiB) : "indisponível";

  const economyButton = byId("globalEcoToggle");
  const economyDot = byId("ecoDot");
  const economyLabel = byId("ecoLabel");
  if (globalEconomy) {
    economyButton.className = "flex items-center gap-2 px-2.5 sm:px-3 py-1.5 rounded border-2 border-[#3E7A56] bg-[#142D20] text-[#4ADE80] text-xs transition-all cursor-pointer";
    economyDot.className = "w-2 h-2 rounded-sm bg-[#4ADE80]";
    economyLabel.textContent = "ON";
    economyButton.title = "Reduz o trabalho do navegador nas sessões sem foco e aplica os modos de segundo plano confirmados para cada jogo.";
    byId("home-eco-help").textContent = "Ligado: reduz o trabalho do navegador sem foco e aplica os modos de segundo plano confirmados para cada jogo.";
  } else {
    economyButton.className = "flex items-center gap-2 px-2.5 sm:px-3 py-1.5 rounded border-2 border-[#6D214F] bg-[#241227] text-[#B69DB3] text-xs transition-all cursor-pointer";
    economyDot.className = "w-2 h-2 rounded-sm bg-[#7D647A]";
    economyLabel.textContent = "OFF";
    economyButton.title = "Para o throttling e novas seleções automáticas. Modos já aplicados dentro de um jogo permanecem.";
    byId("home-eco-help").textContent = "Desligado: sem throttling nem novas seleções. Modos já aplicados dentro de um jogo permanecem.";
  }

  const query = gameSearchQuery.trim().toLocaleLowerCase("pt-BR");
  const visibleGroups = groups.filter((group) => group.name.toLocaleLowerCase("pt-BR").includes(query));
  if (visibleGroups.length === 0) {
    const message = groups.length === 0 ? "Nenhum jogo cadastrado." : "Nenhum jogo encontrado.";
    gameList.innerHTML = `<div class="pixel-panel p-8 text-center"><p class="font-pixel text-sm text-[#B69DB3]">${message}</p></div>`;
    return;
  }

  gameList.innerHTML = visibleGroups.map((group) => {
    const openAccountIds = new Set(runningSessions.map((session) => session.accountId));
    const openCount = group.accounts.filter((account) => openAccountIds.has(account.id)).length;
    const isPokeIdle = group.integration?.id === "pokeidle";
    const isGrandLine = group.integration?.id === "grand-line-idleverse";
    const isValorIdle = group.integration?.id === "valor-idle";
    const huntingCount = isPokeIdle ? group.accounts.filter((account) => {
      const session = sessions.find((item) => item.accountId === account.id);
      return pokeIdleSummaryStatus(session) === "hunting";
    }).length : 0;
    const unknownHuntCount = isPokeIdle ? group.accounts.filter((account) => {
      const session = sessions.find((item) => item.accountId === account.id);
      return session?.status === "running" && pokeIdleSummaryStatus(session) === "unknown";
    }).length : 0;
    const grandLineHuntingCount = isGrandLine ? group.accounts.filter((account) => {
      const session = sessions.find((item) => item.accountId === account.id);
      return grandLineSummaryStatus(session) === "hunting";
    }).length : 0;
    const grandLineUnknownCount = isGrandLine ? group.accounts.filter((account) => {
      const session = sessions.find((item) => item.accountId === account.id);
      return grandLineSummaryStatus(session) === "unknown";
    }).length : 0;
    const accountLimit = group.integration?.accountLimit ?? group.accounts.length;
    const ramAvailable = Number.isFinite(group.memoryMiB);
    const ramMiB = ramAvailable ? Math.max(0, group.memoryMiB) : 0;
    const ramPct = Math.min(100, Math.round((ramMiB / 1200) * 100));
    const ramColor = ramMiB > 800 ? "text-[#F0C05A]" : "text-[#4ADE80]";
    const mode = escapeHtml(homeGameMode(group));
    const groupName = escapeHtml(group.name);
    const groupId = escapeHtml(group.id);
    const controlKey = escapeHtml(group.controlKey || "");
    const executionHost = group.executionHost || hostControlStatus?.gameHosts?.[group.controlKey] || hostControlStatus?.activeHost || "ubuntu";
    const power = hostControlStatus?.gamePower?.[group.controlKey];
    const powerOn = power?.enabled !== false;
    const powerDisabled = !hostControlStatus?.connected || !hostControlStatus.gamePower || hostControlStatus.phase !== "active";
    const powerLabel = powerOn ? "Desligar" : "Ligar";
    const gameHostButtons = ["windows", "ubuntu"].map((target) => {
      const available = Boolean(hostControlStatus?.connected
        && hostControlStatus.gameKeys?.ubuntu?.includes(group.controlKey)
        && hostControlStatus.gameKeys?.windows?.includes(group.controlKey));
      const selected = target === executionHost;
      const disabled = !available || !hostControlStatus?.connected || hostControlStatus.phase !== "active" || selected;
      return `<button type="button" data-game-host="${groupId}" data-game-key="${controlKey}" data-target-host="${target}" aria-pressed="${selected}" title="Executar ${groupName} no ${hostLabel(target)}"${disabled ? " disabled" : ""}>${hostLabel(target)}</button>`;
    }).join("");
    const tag = group.integration?.id === "pokeidle"
      ? "Economia por conta"
      : group.integration?.id === "grand-line-idleverse"
        ? "Modo Light ao perder foco"
        : escapeHtml(group.integration?.name || "Jogo cadastrado");
    const accounts = group.accounts.length > 0
      ? group.accounts.map((account) => {
        const session = sessions.find((item) => item.accountId === account.id);
        const running = session?.status === "running";
        const failed = session?.status === "failed";
        const pokeIdleState = isPokeIdle ? pokeIdleSummaryStatus(session) : null;
        const pokeIdleSummary = session?.pokeIdleSummary;
        const grandLineState = isGrandLine ? grandLineSummaryStatus(session) : null;
        const grandLineSummary = session?.grandLineSummary;
        const valorIdleSummary = session?.valorIdleSummary;
        const valorIdleStatus = session?.valorIdleStatus;
        const statusLabels = { running: "Página aberta", starting: "Abrindo…", stopping: "Fechando…", failed: "Falha ao abrir" };
        const statusLabel = statusLabels[session?.status] || "Sessão parada";
        const slotClass = isPokeIdle
          ? `pokeidle-slot ${pokeIdleState === "hunting" ? "hunt-active" : pokeIdleState === "unknown" ? "hunt-unknown" : "hunt-inactive"}`
          : isGrandLine
            ? `grandline-slot ${grandLineState === "hunting" ? "hunt-active" : grandLineState === "unknown" ? "hunt-unknown" : "hunt-inactive"}`
          : running ? "" : failed ? "offline has-error" : "offline";
        const dotColor = isPokeIdle
          ? pokeIdleState === "hunting" ? "bg-[#4ADE80]" : pokeIdleState === "unknown" ? "bg-[#FBBF24]" : "bg-[#F87171]"
          : isGrandLine
            ? grandLineState === "hunting" ? "bg-[#4ADE80]" : grandLineState === "unknown" ? "bg-[#FBBF24]" : "bg-[#F87171]"
          : running ? "bg-[#4ADE80]" : failed ? "bg-[#FBBF24]" : "bg-[#5E435C]";
        const accountMemory = session && session.status !== "stopped" ? formatMemoryMiB(session.memoryMiB) : "0 MiB";
        return `<div class="instance-slot ${slotClass} px-2.5 py-1.5 flex items-center justify-between gap-2">
          <div class="min-w-0">
            <div class="flex items-center gap-1.5">
              <span class="w-1.5 h-1.5 rounded-sm ${dotColor} shrink-0"></span>
              ${isPokeIdle
                ? renderPokeIdleAccountName(account.name, pokeIdleSummary)
                : `<span class="text-xs font-semibold text-[#F6EEF5] truncate">${escapeHtml(account.name)}</span>`}
            </div>
            ${isPokeIdle
              ? `<div class="pl-3">${renderPokeIdleAccountSummary(pokeIdleSummary, pokeIdleState, account.autoHuntMode)}</div>`
              : isGrandLine
                ? `<div class="pl-3">${renderGrandLineAccountSummary(grandLineSummary, grandLineState)}</div>`
                : isValorIdle
                  ? `<div class="pl-3">${renderValorIdleAccountSummary(valorIdleSummary, session?.status, valorIdleStatus)}</div>`
              : `<div class="text-[11px] text-[#B69DB3] truncate pl-3">${statusLabel}</div>`}
          </div>
          ${session && session.status !== "stopped" ? `<span class="font-pixel text-[10px] text-[#D8B4D4] shrink-0">${escapeHtml(accountMemory)}</span>` : ""}
        </div>`;
      }).join("")
      : `<p class="text-[11px] text-[#7D647A] px-2.5 py-1.5">Adicione uma conta para este jogo.</p>`;

    return `<article data-game-row="${groupId}" class="pixel-game-row p-4 cursor-pointer group" aria-label="Jogo: ${groupName}">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div class="flex items-center gap-3.5 min-w-0">
          <div class="w-14 h-14 rounded bg-[#160A18] border-2 border-[#59264E] flex items-center justify-center shrink-0 group-hover:border-[#F0C05A] transition-colors">${homeGameSprite(group)}</div>
          <div class="min-w-0">
            <div class="flex items-center gap-2.5 flex-wrap">
              <h2 class="font-pixel text-base sm:text-lg text-[#F6EEF5] group-hover:text-[#F0C05A] transition-colors truncate">${groupName}</h2>
              <span class="font-pixel text-[10px] px-2 py-0.5 rounded bg-[#3A1935] text-[#D8B4D4] border border-[#5B2953]">${mode}</span>
            </div>
            <div class="flex items-center gap-3 mt-1 text-xs text-[#B69DB3]">
              <span class="flex items-center gap-1.5">
                <span class="w-2 h-2 rounded-sm ${isPokeIdle ? huntingCount > 0 ? "bg-[#4ADE80]" : unknownHuntCount > 0 ? "bg-[#FBBF24]" : "bg-[#F87171]" : isGrandLine ? grandLineHuntingCount > 0 ? "bg-[#4ADE80]" : grandLineUnknownCount > 0 ? "bg-[#FBBF24]" : "bg-[#F87171]" : openCount > 0 ? "bg-[#4ADE80]" : "bg-[#7D647A]"}"></span>
                <strong class="text-[#F6EEF5]">${isPokeIdle ? `${huntingCount}/${group.accounts.length}` : isGrandLine ? `${grandLineHuntingCount}/${group.accounts.length}` : `${openCount}/${accountLimit}`}</strong> ${isPokeIdle ? `contas em Hunt${unknownHuntCount ? ` · ${unknownHuntCount} verificando` : ""}` : isGrandLine ? `contas caçando${grandLineUnknownCount ? ` · ${grandLineUnknownCount} verificando` : ""}` : "contas com página aberta"}
              </span>
              <span class="text-[#5B2953]">|</span>
              <span>${tag}</span>
            </div>
          </div>
        </div>

        <div class="flex items-center justify-between sm:justify-end gap-2 shrink-0">
          <div class="home-game-host-switch" role="group" aria-label="Computador do jogo ${groupName}">
            <span>Executar em</span>${gameHostButtons}
            <button type="button" class="game-power-button" data-game-power="${groupId}" data-enabled="${!powerOn}" aria-label="${powerLabel} ${groupName}" title="${powerLabel} ${groupName}" aria-pressed="${powerOn}"${powerDisabled ? " disabled" : ""}><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 2v10M6.3 5.8a9 9 0 1 0 11.4 0"/></svg></button>
          </div>
          <div class="w-36">
            <div class="flex items-center justify-between text-[11px] mb-1">
              <span class="text-[#B69DB3]">RAM</span>
              <span class="font-pixel ${ramColor}">${ramAvailable ? formatMemoryMiB(ramMiB) : "indisponível"}</span>
            </div>
            <div class="pixel-bar-bg h-2 w-full" role="meter" aria-label="RAM das contas abertas de ${groupName}" aria-valuemin="0" aria-valuemax="1200" aria-valuenow="${Math.round(ramMiB)}"${ramAvailable ? "" : " aria-valuetext=\"indisponível\""}>
              <div class="pixel-bar-fill h-full ${ramColor}" style="width: ${ramAvailable ? ramPct : 0}%"></div>
            </div>
          </div>
          <button type="button" data-open-game="${groupId}" class="home-open-game px-2.5 py-1.5 rounded bg-[#231126] border border-[#5B2953] group-hover:border-[#F0C05A] group-hover:bg-[#6D214F] transition-colors flex items-center gap-1.5">
            <span class="font-pixel text-[11px] text-[#F6EEF5]">ABRIR</span>
            <span class="font-pixel text-xs text-[#F0C05A]">▶</span>
          </button>
          <button type="button" data-delete-group="${groupId}" class="home-group-delete" title="Excluir ${groupName}" aria-label="Excluir o grupo ${groupName}">
            <svg class="w-4 h-4 pixel-art" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
              <rect x="5" y="1" width="6" height="2"/><rect x="3" y="3" width="10" height="2"/>
              <rect x="4" y="5" width="8" height="9"/><rect x="2" y="3" width="2" height="3"/><rect x="12" y="3" width="2" height="3"/>
              <rect x="6" y="7" width="1" height="5" fill="#130A14"/><rect x="9" y="7" width="1" height="5" fill="#130A14"/>
            </svg>
          </button>
          <button type="button" data-edit-group="${groupId}" class="home-group-edit" title="Editar ${groupName}" aria-label="Editar o grupo ${groupName}">
            <svg class="w-4 h-4 pixel-art" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
              <rect x="10" y="1" width="4" height="2"/><rect x="12" y="3" width="2" height="2"/>
              <rect x="4" y="9" width="8" height="2"/><rect x="3" y="11" width="8" height="2"/>
              <rect x="2" y="13" width="3" height="2"/><rect x="5" y="7" width="7" height="2"/>
            </svg>
          </button>
        </div>
      </div>

      <div class="mt-3.5 pt-3 border-t border-[#3B1D36]/80 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2">${accounts}</div>
    </article>`;
  }).join("");
}

function renderAccounts(group) {
  const list = byId("account-list");
  list.replaceChildren();
  if (group.accounts.length === 0) {
    const empty = document.createElement("div");
    empty.className = "account-empty";
    empty.textContent = "Adicione uma conta para abrir uma sessão deste jogo.";
    list.append(empty);
    return;
  }

  for (const account of group.accounts) {
    const session = sessions.find((item) => item.accountId === account.id);
    const running = session?.status === "running";
    const selected = account.id === selectedAccountId;
    const card = document.createElement("article");
    card.className = `account-card${selected ? " is-selected" : ""}`;
    const identity = document.createElement("button");
    identity.type = "button";
    identity.className = "account-identity";
    identity.setAttribute("aria-label", `${running ? "Selecionar" : "Abrir"} conta ${account.name}`);
    identity.setAttribute("aria-pressed", String(selected));
    identity.title = selected ? "Esta conta está em exibição" : running ? "Clique para selecionar esta conta" : "Clique para abrir esta conta. Dê duplo clique no nome para renomear.";
    const icon = document.createElement("span");
    icon.className = "account-icon";
    icon.textContent = account.name.slice(0, 1).toUpperCase();
    const copy = document.createElement("span");
    copy.className = "account-copy";
    const title = document.createElement("strong");
    title.className = "account-name";
    title.title = "Dê duplo clique para renomear";
    title.textContent = account.name;
    const stateLabels = { running: "Página aberta", starting: "Abrindo", stopping: "Fechando", failed: "Falha ao abrir" };
    const state = session?.status ?? "stopped";
    const stateClass = state === "running" ? "running" : state === "starting" || state === "stopping" ? "starting" : "stopped";
    const stateIndicator = document.createElement("span");
    stateIndicator.className = `account-status-indicator ${stateClass}`;
    stateIndicator.setAttribute("role", "img");
    stateIndicator.setAttribute("aria-label", stateLabels[state] ?? "Sessão parada");
    stateIndicator.title = stateLabels[state] ?? "Sessão parada";
    const nameLine = document.createElement("span");
    nameLine.className = "account-name-line";
    nameLine.append(title, stateIndicator);
    const status = document.createElement("span");
    status.className = `account-status${running ? " running" : ""}`;
    const memoryLabel = session?.status === "stopped" || !session ? "0 MiB" : formatMemoryMiB(session.memoryMiB);
    status.textContent = `${memoryLabel} RAM`;
    status.title = `${session?.error || "Página aberta não confirma login ou conexão com o servidor do jogo."} RAM residente do processo de renderização desta conta.`;
    copy.append(nameLine, status);
    identity.append(icon, copy);
    const audioMuted = account.audioMuted === true;
    const audioButton = document.createElement("button");
    audioButton.type = "button";
    audioButton.className = "account-mute-button";
    audioButton.setAttribute("aria-label", `${audioMuted ? "Ativar som" : "Silenciar"} da conta ${account.name}`);
    audioButton.setAttribute("aria-pressed", String(audioMuted));
    audioButton.title = `${audioMuted ? "Ativar som" : "Silenciar"} da conta ${account.name}`;
    audioButton.innerHTML = audioMuted
      ? `<svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4V5Z"/><path d="m16 9 5 6m0-6-5 6"/></svg>`
      : `<svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4V5Z"/><path d="M15 9a5 5 0 0 1 0 6m3-9a9 9 0 0 1 0 12"/></svg>`;
    audioButton.addEventListener("click", () => runAction(async () => {
      await window.idleFrancis.setAccountAudioMuted(group.id, account.id, !audioMuted);
      await refresh();
    }));
    const contents = document.createElement("div");
    contents.className = "account-card-content";
    contents.append(identity, audioButton);
    const actions = document.createElement("div");
    actions.className = "account-actions";
    const selectAccount = () => runAction(async () => {
      await window.idleFrancis.startAccount(group.id, account.id);
      await refresh();
    });
    let accountClickTimer = null;
    identity.addEventListener("click", (event) => {
      const clickedName = event.target instanceof Element && event.target.closest(".account-name");
      if (!clickedName) {
        if (accountClickTimer !== null) clearTimeout(accountClickTimer);
        accountClickTimer = null;
        selectAccount();
        return;
      }
      if (event.detail >= 2) {
        if (accountClickTimer !== null) clearTimeout(accountClickTimer);
        accountClickTimer = null;
        openAccountDialog(group.id, account);
        return;
      }
      if (accountClickTimer !== null) clearTimeout(accountClickTimer);
      accountClickTimer = setTimeout(() => {
        accountClickTimer = null;
        selectAccount();
      }, 500);
    });
    card.addEventListener("click", (event) => {
      if (event.target instanceof Element && event.target.closest("button, input, select, label")) return;
      selectAccount();
    });
    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.className = "icon-button danger-text";
    deleteButton.title = `Remover ${account.name}`;
    deleteButton.textContent = "×";
    deleteButton.addEventListener("click", () => runAction(async () => {
      if (!window.confirm(`Remover a conta “${account.name}” e fechar sua sessão?`)) return;
      await window.idleFrancis.deleteAccount(group.id, account.id);
      await refresh();
    }));
    actions.append(deleteButton);
    card.append(contents, actions);
    list.append(card);
  }
}

function renderRotomButton(group) {
  const button = byId("rotom-sniper-button");
  const isPokeIdle = group?.integration?.id === "pokeidle";
  button.hidden = !isPokeIdle;
  if (!isPokeIdle) return;

  const account = group.accounts.find((item) => item.id === selectedAccountId);
  const running = account && sessions.some((session) => session.accountId === account.id && session.status === "running");
  const enabled = (group.extensionIds ?? []).includes(ROTOM_SNIPER_EXTENSION_ID);
  button.disabled = !enabled || !account || !running;
  button.title = !enabled
    ? "Ative o Rotom Sniper em Configurações → Extensões para este grupo."
    : !account ? "Abra e selecione uma conta PokéIdle para usar o Rotom Sniper."
      : running ? `Abrir o Cockpit do Rotom para ${account.name}`
        : "Abra esta conta PokéIdle para usar o Rotom Sniper.";
  button.setAttribute("aria-label", account ? `Abrir Rotom Sniper para ${account.name}` : "Abrir Rotom Sniper para a conta em foco");
}

function render() {
  requestAnimationFrame(updateGameViewLayout);
  const state = JSON.stringify([groups, sessions, selectedGroupId, selectedAccountId, globalEconomy, hostControlStatus, extensions, extensionSessions, settingsOpen, settingsTab, extensionGroupId, gameSearchQuery, Math.floor(Date.now() / 60_000)]);
  if (state === lastRenderedState) return;
  lastRenderedState = state;
  const economyButton = byId("economy-toggle");
  economyButton.textContent = `Modo econômico global: ${globalEconomy ? "ligado" : "desligado"}`;
  economyButton.classList.toggle("enabled", globalEconomy);
  economyButton.setAttribute("aria-pressed", String(globalEconomy));
  economyButton.title = globalEconomy
    ? "Reduz o trabalho do navegador nas sessões sem foco. PokéIdle mantém o modo salvo de cada conta e Grand Line seleciona Modo Light ao perder foco."
    : "Para o throttling e novas seleções automáticas. Modos que já foram selecionados dentro de um jogo permanecem até serem alterados lá.";
  byId("economy-help").textContent = globalEconomy
    ? "Ligado: menos trabalho do navegador sem foco; modo salvo por conta no PokéIdle e Modo Light no Grand Line quando ele perde foco."
    : "Desligado: sem throttling nem novas seleções. Modos já aplicados no jogo permanecem.";
  const group = groups.find((item) => item.id === selectedGroupId);
  const isHome = !settingsOpen && !group;
  homeScreen.hidden = false;
  homeScreen.classList.toggle("header-only", !isHome && !settingsOpen);
  homeScreen.classList.toggle("settings-mode", settingsOpen);
  shell.hidden = isHome;
  shell.classList.toggle("game-mode", !settingsOpen && Boolean(group));
  shell.classList.toggle("settings-mode", settingsOpen);
  shell.classList.remove("home-mode");
  byId("game-context-header").hidden = settingsOpen || !group;
  const currentLocationLabel = settingsOpen ? "Configurações" : group?.name ?? "Início";
  byId("current-location-label").textContent = currentLocationLabel;
  byId("current-location-icon").textContent = settingsOpen ? "⚙" : group ? group.name.slice(0, 1).toUpperCase() : "⌂";
  byId("current-location-nav").setAttribute("aria-label", `Local atual: ${currentLocationLabel}`);
  const headerGroup = settingsOpen ? null : group;
  byId("openAddGameLabel").textContent = headerGroup ? "Adicionar conta" : "Adicionar Jogo";
  byId("openAddGameBtn").setAttribute("aria-label", headerGroup ? `Adicionar conta para ${headerGroup.name}` : "Adicionar jogo");
  renderGroups();
  byId("open-settings").setAttribute("aria-pressed", String(settingsOpen));
  byId("settings-view").hidden = !settingsOpen;
  gameView.hidden = settingsOpen || !group;
  renderHome();
  if (settingsOpen) {
    renderSettings();
    return;
  }
  if (!group) {
    return;
  }
  renderAccounts(group);
  renderRotomButton(group);
}

async function refresh() {
  const refreshId = ++latestRefresh;
  const [runtime, library, preferences, extensionSnapshot] = await Promise.all([
    window.idleFrancis.getRuntimeSnapshot(),
    window.idleFrancis.getLibrarySnapshot(),
    window.idleFrancis.getPreferences(),
    window.idleFrancis.getExtensionsSnapshot(),
  ]);
  if (refreshId !== latestRefresh) return;
  byId("launch-at-startup").checked = preferences.launchAtSystemStartup;
  byId("restore-sessions").checked = preferences.restoreGameSessions;
  byId("startup-note").textContent = runtime.host === "ubuntu"
    ? "No Ubuntu Server, requer Xvfb e serviço do usuário com execução após o boot."
    : "No Windows, fechar oculta o app e mantém as sessões. Reabra pelo ícone da bandeja; use Sair ali para encerrar.";
  byId("host-name").textContent = runtime.hostLabel;
  hostControlStatus = runtime.hostControl ?? await window.idleFrancis.getHostControlSnapshot();
  renderHostControl();
  const syncWarning = byId("library-sync-warning");
  syncWarning.hidden = !library.librarySyncStatus;
  syncWarning.textContent = library.librarySyncStatus ? "Sincronização da biblioteca: " + library.librarySyncStatus : "";
  groups = library.groups;
  sessions = library.sessions;
  extensions = extensionSnapshot.extensions;
  extensionSessions = extensionSnapshot.sessions;
  selectedAccountId = library.selectedAccountId;
  globalEconomy = library.globalEconomy;
  if (!groups.some((group) => group.id === selectedGroupId)) selectedGroupId = null;
  if (selectedGroupId) {
    const focusedAccountId = await window.idleFrancis.selectGroup(selectedGroupId);
    const selectedGroup = groups.find((group) => group.id === selectedGroupId);
    selectedAccountId = focusedAccountId ?? selectedGroup?.accounts[0]?.id ?? null;
  } else selectedAccountId = null;
  render();
}

function renderSettings() {
  for (const tabButton of document.querySelectorAll("[data-settings-tab]")) {
    const selected = tabButton.dataset.settingsTab === settingsTab;
    tabButton.setAttribute("aria-pressed", String(selected));
    byId(`settings-panel-${tabButton.dataset.settingsTab}`).hidden = !selected;
  }

  const passSchedule = hostControlStatus?.pokeIdlePassSchedule;
  const passEnabled = byId("pokeidle-pass-enabled");
  const passTime = byId("pokeidle-pass-time");
  const passNote = byId("pokeidle-pass-note");
  const passScheduleAvailable = Boolean(hostControlStatus?.connected && passSchedule);
  passEnabled.checked = passSchedule?.enabled ?? true;
  passEnabled.disabled = !passScheduleAvailable;
  if (document.activeElement !== passTime) passTime.value = passSchedule?.time ?? "16:00";
  passTime.disabled = !passScheduleAvailable || !passEnabled.checked;
  passNote.textContent = passScheduleAvailable
    ? "Horário de Brasília. A mesma opção vale no Windows e no Ubuntu."
    : hostControlStatus?.error || "Aguardando conexão com o controle do Ubuntu para carregar esta configuração compartilhada.";

  const grandLineSchedule = hostControlStatus?.grandLineDailyRewardSchedule;
  const grandLineEnabled = byId("grandline-daily-enabled");
  const grandLineTime = byId("grandline-daily-time");
  const grandLineNote = byId("grandline-daily-note");
  const grandLineAvailable = Boolean(hostControlStatus?.connected && grandLineSchedule);
  grandLineEnabled.checked = grandLineSchedule?.enabled ?? true;
  grandLineEnabled.disabled = !grandLineAvailable;
  if (document.activeElement !== grandLineTime) grandLineTime.value = grandLineSchedule?.time ?? "01:00";
  grandLineTime.disabled = !grandLineAvailable || !grandLineEnabled.checked;
  const validation = hostControlStatus?.grandLineDailyRewardValidation;
  if (!grandLineAvailable) grandLineNote.textContent = hostControlStatus?.error || "Aguardando conexão com o controle do Ubuntu.";
  else if (validation) {
    const elapsed = Date.now() - validation.startedAt;
    const expectedDays = Math.min(7, Math.max(0, Math.floor(elapsed / 86400000) + 1));
    const successful = validation.accountIds.every((accountId) => Array.from({ length: expectedDays }, (_, day) =>
      validation.reports?.some((report) => report.accountId === accountId && report.scheduledFor === validation.startedAt + day * 86400000
        && ["claimed", "already-claimed"].includes(report.result))));
    grandLineNote.textContent = elapsed >= 7 * 86400000
      ? (successful ? "Validação concluída: sete dias de resgates confirmados." : "Aviso: houve um resgate não confirmado durante a semana de validação.")
      : (successful ? `Acompanhamento do Grand Line: ${expectedDays}/7 dias confirmados. Avisaremos se algum resgate falhar.` : "Aviso: há um resgate diário sem confirmação. Confira as sessões e o estado do jogo.");
  } else grandLineNote.textContent = "Acompanhamento de sete dias iniciado no primeiro agendamento. Esta configuração é compartilhada entre Windows e Ubuntu.";

  const picker = byId("extensions-group-select");
  if (!groups.some((group) => group.id === extensionGroupId)) extensionGroupId = selectedGroupId ?? groups[0]?.id ?? null;
  picker.replaceChildren();
  for (const group of groups) {
    const option = document.createElement("option");
    option.value = group.id;
    option.textContent = group.name;
    picker.append(option);
  }
  picker.disabled = groups.length === 0;
  if (extensionGroupId) picker.value = extensionGroupId;
  else picker.value = "";
  renderExtensionCatalog();
}

function renderExtensionCatalog() {
  const container = byId("extension-catalog");
  const group = groups.find((item) => item.id === extensionGroupId);
  container.replaceChildren();
  byId("extension-import-file").disabled = !group;
  byId("extension-import-folder").disabled = !group;
  if (!group) {
    const empty = document.createElement("p");
    empty.className = "settings-note";
    empty.textContent = "Crie um grupo de jogo para instalar extensões nele.";
    container.append(empty);
    return;
  }

  const visibleExtensions = extensions.filter((extension) => !extension.gameId || extension.gameId === group.integration?.id);
  if (visibleExtensions.length === 0) {
    const empty = document.createElement("p");
    empty.className = "settings-note";
    empty.textContent = group.integration?.id === "pokeidle"
      ? "As extensões cadastradas ainda estão sendo carregadas."
      : "Nenhuma extensão foi importada para esta instalação. Você pode importar uma pasta, um .zip ou um .crx.";
    container.append(empty);
    return;
  }

  for (const extension of visibleExtensions) {
    const card = document.createElement("article");
    const runtime = extensionSessions.filter((item) => item.groupId === group.id && item.extensionId === extension.id);
    const runtimeError = runtime.find((item) => item.state === "error");
    const loaded = runtime.some((item) => item.state === "loaded");
    const enabled = group.extensionIds.includes(extension.id);
    const unavailableGame = Boolean(extension.gameId && extension.gameId !== group.integration?.id);
    card.className = `extension-card${extension.compatibility === "partial" ? " partial" : ""}${unavailableGame ? " unavailable" : ""}`;

    const copy = document.createElement("div");
    copy.className = "extension-card-copy";
    const title = document.createElement("h3");
    title.className = "extension-card-title";
    title.textContent = extension.name;
    const state = document.createElement("span");
    state.className = `extension-state${extension.state === "error" || runtimeError ? " error" : extension.compatibility === "partial" ? " partial" : ""}`;
    state.textContent = runtimeError ? "Falha ao carregar" : extension.state === "error" ? "Falha no pacote" : loaded ? "Carregada" : enabled ? "Instalada no grupo" : extension.state === "available" ? "Disponível" : "Instalada";
    title.append(state);
    copy.append(title);

    const source = document.createElement("p");
    source.textContent = extension.source === "chrome-web-store"
      ? `Chrome Web Store${extension.version ? ` · versão ${extension.version}` : ""}`
      : `Importada neste computador${extension.version ? ` · versão ${extension.version}` : ""}`;
    copy.append(source);
    if (extension.storeUrl) {
      const openStore = document.createElement("button");
      openStore.type = "button";
      openStore.className = "extension-store-link";
      openStore.dataset.extensionStore = extension.id;
      openStore.textContent = "Ver na Chrome Web Store";
      copy.append(openStore);
    }
    const permissions = [...extension.permissions, ...extension.hostPermissions];
    if (permissions.length > 0) {
      const permissionLine = document.createElement("p");
      permissionLine.textContent = `Permissões declaradas: ${permissions.join(", ")}`;
      copy.append(permissionLine);
    }
    for (const warning of [...extension.warnings, ...(runtimeError ? [runtimeError.message] : []), ...(extension.error ? [extension.error] : [])]) {
      const warningLine = document.createElement("p");
      warningLine.className = "extension-warning";
      warningLine.textContent = warning;
      copy.append(warningLine);
    }

    const control = document.createElement("label");
    control.className = "extension-card-control";
    control.textContent = enabled ? "Neste grupo" : "Adicionar ao grupo";
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = enabled;
    checkbox.disabled = unavailableGame || extension.compatibility === "unsupported";
    checkbox.dataset.extensionId = extension.id;
    checkbox.setAttribute("aria-label", `${enabled ? "Remover" : "Instalar"} ${extension.name} ${enabled ? "deste" : "neste"} grupo`);
    control.append(checkbox);
    card.append(copy, control);
    container.append(card);
  }
}

async function runAction(action) {
  try {
    await action();
  } catch (error) {
    showError(error);
  }
}

async function deleteGameGroup(groupId) {
  const group = groups.find((item) => item.id === groupId);
  if (!group || !window.confirm(`Excluir o grupo “${group.name}” e suas ${group.accounts.length} contas?`)) return;
  await window.idleFrancis.deleteGroup(group.id);
  if (selectedGroupId === group.id) {
    selectedGroupId = null;
    selectedAccountId = null;
  }
  await refresh();
}

function openGroupDialog(group = null) {
  editingGroupId = group?.id ?? null;
  const form = byId("group-form");
  form.reset();
  byId("group-error").textContent = "";
  byId("group-dialog-title").textContent = group ? "Editar grupo de jogo" : "Novo grupo de jogo";
  form.elements.name.value = group?.name ?? "";
  form.elements.url.value = group?.url ?? "";
  byId("group-rule-note").hidden = true;
  if (!group) void updateGroupRuleNote().catch(() => {});
  groupDialog.showModal();
}

function openAccountDialog(groupId, account = null) {
  editingAccountId = account?.id ?? null;
  accountDialogGroupId = groupId;
  const form = byId("account-form");
  form.reset();
  form.elements.name.value = account?.name ?? "";
  byId("account-error").textContent = "";
  byId("account-dialog-title").textContent = account ? "Renomear conta" : "Adicionar conta";
  byId("save-account").textContent = account ? "Salvar nome" : "Adicionar conta";
  const group = groups.find((item) => item.id === groupId);
  const syncField = byId("hunt-sync-name-field");
  syncField.hidden = !account || group?.integration?.id !== "pokeidle";
  form.elements.huntSyncName.value = account?.huntSyncName || account?.name || "";
  const note = byId("account-rule-note");
  note.hidden = Boolean(account) || !group?.integration?.accountRuleNote;
  if (!note.hidden) {
    const count = groups.filter((item) => item.integration?.id === group.integration.id).reduce((sum, item) => sum + item.accounts.length, 0);
    note.textContent = `${group.integration.name}: até ${group.integration.accountLimit} contas. Você tem ${count} cadastradas aqui. ${group.integration.accountRuleNote} Conte também contas fora do app.`;
  }
  accountDialog.showModal();
}

function openAddGameOrAccount() {
  const group = settingsOpen ? null : groups.find((item) => item.id === selectedGroupId);
  if (!group) {
    openGroupDialog();
    return;
  }

  const integration = group.integration;
  const integrationCount = integration?.id
    ? groups.filter((item) => item.integration?.id === integration.id).reduce((sum, item) => sum + item.accounts.length, 0)
    : group.accounts.length;
  if (integration?.accountLimit !== undefined && integrationCount >= integration.accountLimit) {
    showError(`${integration.name} permite até ${integration.accountLimit} contas por pessoa neste aplicativo.`);
    return;
  }
  openAccountDialog(group.id);
}

async function updateGroupRuleNote() {
  const input = byId("group-form").elements.url;
  const url = input.value;
  const integration = await window.idleFrancis.getGameIntegration(url);
  if (input.value !== url || editingGroupId) return;
  const note = byId("group-rule-note");
  note.hidden = !integration?.accountRuleNote;
  note.textContent = integration ? `${integration.name}: até ${integration.accountLimit} contas. ${integration.accountRuleNote}` : "";
}

byId("group-form").elements.url.addEventListener("input", () => { void updateGroupRuleNote().catch(() => {}); });

for (const button of document.querySelectorAll("[data-close-dialog]")) {
  button.addEventListener("click", () => byId(button.dataset.closeDialog).close());
}

byId("new-group").addEventListener("click", () => openGroupDialog());
byId("openAddGameBtn").addEventListener("click", openAddGameOrAccount);
byId("gameSearchInput").addEventListener("input", (event) => {
  gameSearchQuery = event.currentTarget.value;
  renderHome();
});
const showHome = () => {
  selectedGroupId = null;
  selectedAccountId = null;
  settingsOpen = false;
  render();
};
byId("brand-home").addEventListener("click", showHome);
byId("home-brand").addEventListener("click", showHome);
homeScreen.addEventListener("click", (event) => {
  const navigationButton = event.target instanceof Element ? event.target.closest("[data-nav]") : null;
  if (navigationButton) {
    switch (navigationButton.dataset.nav) {
      case "home":
        showHome();
        break;
      case "settings":
        settingsOpen = true;
        render();
        break;
    }
    return;
  }

  const editGroupButton = event.target instanceof Element ? event.target.closest("[data-edit-group]") : null;
  if (editGroupButton) {
    const group = groups.find((item) => item.id === editGroupButton.dataset.editGroup);
    if (group) openGroupDialog(group);
    return;
  }

  const deleteButton = event.target instanceof Element ? event.target.closest("[data-delete-group]") : null;
  if (deleteButton) {
    event.preventDefault();
    event.stopPropagation();
    void runAction(() => deleteGameGroup(deleteButton.dataset.deleteGroup));
    return;
  }

  const powerButton = event.target instanceof Element ? event.target.closest("[data-game-power]") : null;
  if (powerButton) {
    event.preventDefault();
    event.stopPropagation();
    void runAction(async () => {
      hostControlStatus = await window.idleFrancis.setGamePower(powerButton.dataset.gamePower, powerButton.dataset.enabled === "true");
      await refresh();
    });
    return;
  }

  const gameHostButton = event.target instanceof Element ? event.target.closest("[data-game-host]") : null;
  if (gameHostButton) {
    event.preventDefault();
    event.stopPropagation();
    void runAction(async () => {
      const group = groups.find((item) => item.id === gameHostButton.dataset.gameHost);
      const target = gameHostButton.dataset.targetHost;
      if (!group || (target !== "windows" && target !== "ubuntu") || !hostControlStatus?.connected) return;
      const source = group.executionHost || hostControlStatus.gameHosts?.[group.controlKey] || hostControlStatus.activeHost;
      if (source === target) return;
      if (!window.confirm(`Mover ${group.name} de ${hostLabel(source)} para ${hostLabel(target)}? As contas desse jogo param na origem antes de abrir no destino. Os outros jogos continuam onde estão.`)) return;
      hostControlStatus = await window.idleFrancis.requestGameHostSwitch(group.id, target);
      renderHostControl();
      await refresh();
    });
    return;
  }

  const row = event.target instanceof Element ? event.target.closest("[data-open-game], [data-game-row]") : null;
  const groupId = row?.dataset.openGame ?? row?.dataset.gameRow;
  const group = groups.find((item) => item.id === groupId);
  if (group) void openGameGroup(group);
});
byId("group-list").addEventListener("click", (event) => {
  const button = event.target instanceof Element ? event.target.closest(".group-item") : null;
  if (!button) return;
  const group = groups.find((item) => item.id === button.dataset.groupId);
  if (group) void openGameGroup(group);
});
byId("open-settings").addEventListener("click", () => {
  settingsOpen = !settingsOpen;
  render();
});
for (const button of document.querySelectorAll("[data-settings-tab]")) {
  button.addEventListener("click", () => {
    settingsTab = button.dataset.settingsTab;
    render();
  });
}
function savePokeIdlePassSchedule() {
  runAction(async () => {
    try {
      await window.idleFrancis.setPokeIdlePassSchedule({
        enabled: byId("pokeidle-pass-enabled").checked,
        time: byId("pokeidle-pass-time").value,
      });
    } finally {
      await refresh();
    }
  });
}
byId("pokeidle-pass-enabled").addEventListener("change", savePokeIdlePassSchedule);
byId("pokeidle-pass-time").addEventListener("change", savePokeIdlePassSchedule);
function saveGrandLineDailyRewardSchedule() {
  runAction(async () => {
    try { await window.idleFrancis.setGrandLineDailyRewardSchedule({
      enabled: byId("grandline-daily-enabled").checked,
      time: byId("grandline-daily-time").value,
    }); } finally { await refresh(); }
  });
}
byId("grandline-daily-enabled").addEventListener("change", saveGrandLineDailyRewardSchedule);
byId("grandline-daily-time").addEventListener("change", saveGrandLineDailyRewardSchedule);
byId("extensions-group-select").addEventListener("change", () => {
  extensionGroupId = byId("extensions-group-select").value || null;
  render();
});
byId("extension-catalog").addEventListener("change", (event) => {
  const checkbox = event.target;
  if (!(checkbox instanceof HTMLInputElement) || !checkbox.dataset.extensionId) return;
  const group = groups.find((item) => item.id === extensionGroupId);
  if (!group) return;
  const nextIds = new Set(group.extensionIds);
  if (checkbox.checked) nextIds.add(checkbox.dataset.extensionId);
  else nextIds.delete(checkbox.dataset.extensionId);
  runAction(async () => {
    try {
      await window.idleFrancis.setGroupExtensions(group.id, [...nextIds]);
    } finally {
      await refresh();
    }
  });
});
byId("extension-catalog").addEventListener("click", (event) => {
  const button = event.target instanceof Element ? event.target.closest("[data-extension-store]") : null;
  if (!button?.dataset.extensionStore) return;
  runAction(() => window.idleFrancis.openExtensionStore(button.dataset.extensionStore));
});
for (const [id, sourceKind] of [["extension-import-file", "file"], ["extension-import-folder", "folder"]]) {
  byId(id).addEventListener("click", () => runAction(async () => {
    if (!extensionGroupId) return;
    try {
      await window.idleFrancis.importGameExtension(extensionGroupId, sourceKind);
    } finally {
      await refresh();
    }
  }));
}
for (const button of document.querySelectorAll("[data-host-target]")) {
  button.addEventListener("click", () => runAction(async () => {
    const target = button.dataset.hostTarget;
    if (target !== "windows" && target !== "ubuntu") return;
    if (hostControlStatus?.allGamesOnHost?.[target] || !hostControlStatus?.connected || !hostControlStatus.activeHost) return;
    const next = hostLabel(target);
    if (!window.confirm(`Mover todos os jogos para ${next}? Cada jogo vai parar no computador de origem antes de abrir no destino. Os jogos sem cadastro correspondente em ${next} impedem a troca.`)) return;
    hostControlStatus = await window.idleFrancis.requestHostSwitch(target);
    renderHostControl();
    await refresh();
  }));
}
for (const [id, key] of [["launch-at-startup", "launchAtSystemStartup"], ["restore-sessions", "restoreGameSessions"]]) {
  byId(id).addEventListener("change", () => runAction(async () => {
    try {
      await window.idleFrancis.updatePreferences({ [key]: byId(id).checked });
    } finally {
      await refresh();
    }
  }));
}

byId("economy-toggle").addEventListener("click", () => runAction(async () => {
  const enabled = !globalEconomy;
  await window.idleFrancis.setGlobalEconomy(enabled);
  globalEconomy = enabled;
  render();
}));
byId("globalEcoToggle").addEventListener("click", () => runAction(async () => {
  const enabled = !globalEconomy;
  await window.idleFrancis.setGlobalEconomy(enabled);
  globalEconomy = enabled;
  render();
}));
byId("rotom-sniper-button").addEventListener("click", () => runAction(async () => {
  const group = groups.find((item) => item.id === selectedGroupId);
  if (!group) return;
  await window.idleFrancis.openRotomCockpit(group.id);
}));
byId("group-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const name = form.elements.name.value;
  const url = form.elements.url.value;
  runAction(async () => {
    try {
      const group = editingGroupId
        ? await window.idleFrancis.updateGroup(editingGroupId, name, url)
        : await window.idleFrancis.createGroup(name, url);
      selectedGroupId = group.id;
      groupDialog.close();
      await refresh();
    } catch (error) {
      byId("group-error").textContent = error instanceof Error ? error.message : String(error);
    }
  });
});

byId("account-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const name = event.currentTarget.elements.name.value;
  const syncName = event.currentTarget.elements.huntSyncName.value.trim();
  const syncEnabled = !byId("hunt-sync-name-field").hidden;
  runAction(async () => {
    try {
      if (editingAccountId) {
        if (syncEnabled) await window.idleFrancis.setHuntSyncName(accountDialogGroupId, editingAccountId, syncName || name);
        await window.idleFrancis.renameAccount(accountDialogGroupId, editingAccountId, name);
      }
      else await window.idleFrancis.createAccount(accountDialogGroupId, name);
      accountDialog.close();
      await refresh();
    } catch (error) {
      byId("account-error").textContent = error instanceof Error ? error.message : String(error);
    }
  });
});

void window.idleFrancis.getAppVersion().then((version) => {
  byId("app-version").textContent = `v${version}`;
}).catch(() => {});

void refresh().catch(showError);
setInterval(() => { void refresh().catch(() => {}); }, 3000);
