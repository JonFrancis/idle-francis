const byId = (id) => document.getElementById(id);
const statusLabels = { running: "Página aberta", starting: "Abrindo…", stopping: "Fechando…", stopped: "Sessão parada", failed: "Falha ao abrir" };

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" })[character]);
}

function hostLabel(host) { return host === "windows" ? "Windows" : "Ubuntu"; }

function formatMemory(memoryMiB) {
  if (!Number.isFinite(memoryMiB) || memoryMiB < 0) return "—";
  if (memoryMiB >= 1024) return `${(memoryMiB / 1024).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} GB`;
  return `${Math.round(memoryMiB)} MiB`;
}

function sessionStatus(session) {
  return session && statusLabels[session.status] ? session.status : "stopped";
}

function pokeIdleState(session) {
  if (session?.status === "failed") return "disconnected";
  if (session?.status === "starting" || session?.status === "stopping") return "unknown";
  if (session?.status !== "running") return "stopped";
  const state = session.pokeIdleSummary?.huntState;
  return ["hunting", "idle", "outside", "disconnected"].includes(state) ? state : "unknown";
}

function grandLineState(session) {
  if (!session || session.status === "stopped") return "stopped";
  if (session.status !== "running") return "unknown";
  const state = session.grandLineSummary?.huntState;
  return state === "hunting" || state === "idle" ? state : "unknown";
}

function statusPresentation(session, integrationId) {
  if (integrationId === "pokeidle") {
    const state = pokeIdleState(session);
    if (state === "hunting") return { label: "Hunt ativa", tone: "good" };
    if (state === "idle") return { label: session?.pokeIdleSummary?.statusText || "Sem ganho recente de XP", tone: "warning" };
    if (state === "outside") return { label: "Sem Hunt", tone: "error" };
    if (state === "disconnected") return { label: session?.pokeIdleSummary?.statusText || "Jogo sem conexão", tone: "error" };
    return { label: session?.status === "stopped" || !session ? "Sessão parada" : "Verificando Hunt…", tone: "warning" };
  }
  if (integrationId === "grand-line-idleverse") {
    const state = grandLineState(session);
    return {
      label: state === "hunting" ? "Caçando" : state === "idle" || state === "stopped" ? "Sem Hunt" : "Verificando",
      tone: state === "hunting" ? "good" : state === "idle" || state === "stopped" ? "error" : "warning",
    };
  }
  return { label: statusLabels[sessionStatus(session)], tone: session?.status === "running" ? "good" : session?.status === "failed" ? "error" : session?.status === "starting" || session?.status === "stopping" ? "warning" : "" };
}

function formatPokeIdleHuntDuration(summary, state, now = Date.now()) {
  if (state !== "hunting" || !Number.isSafeInteger(summary?.sessionStartedAt) || summary.sessionStartedAt < 0) return "";
  const minutes = Math.floor(Math.max(0, now - summary.sessionStartedAt) / 60_000);
  return `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, "0")}min`;
}

function renderPokeIdleSummary(summary, session) {
  if (!summary) return `<span>${escapeHtml(statusPresentation(session, "pokeidle").label)}</span>`;
  const state = pokeIdleState(session);
  const status = statusPresentation(session, "pokeidle");
  const level = Number.isSafeInteger(summary.trainerLevel) ? summary.trainerLevel : "—";
  const activePokemon = summary.activePokemon?.name ? ` · ${escapeHtml(summary.activePokemon.name)}` : "";
  const huntDuration = formatPokeIdleHuntDuration(summary, state);
  const best = summary.bestPokemon
    ? `Destaque: ${summary.bestPokemon.shiny ? "✦ " : ""}${escapeHtml(summary.bestPokemon.name)}${summary.bestPokemon.note == null ? "" : ` · nota ${summary.bestPokemon.note.toLocaleString("pt-BR", { maximumFractionDigits: 3 })}`}`
    : "Destaque: nenhuma captura nesta sessão";
  const rareDrops = Array.isArray(summary.rareDrops) && summary.rareDrops.length
    ? summary.rareDrops.map((drop) => `${drop.count}× ${escapeHtml(drop.name)}`).join(" · ")
    : "nenhum drop raro";
  const safeStatus = state === "hunting" ? "good" : state === "idle" || state === "outside" || state === "disconnected" ? status.tone : "warning";
  return `<span class="${safeStatus}">${escapeHtml(status.label)}${activePokemon}${huntDuration ? ` · ${huntDuration}` : ""}</span>
    <span>Nv. ${level} · Shiny: ${Number(summary.shiniesSeen) || 0} vistos / ${Number(summary.shiniesCaught) || 0} capturados</span>
    <span>${best}</span>
    <span>Drops raros: ${rareDrops}</span>`;
}

function renderGrandLineSummary(summary, session) {
  const state = grandLineState(session);
  const level = Number.isSafeInteger(summary?.accountLevel) ? summary.accountLevel : "—";
  const status = state === "hunting" ? "Caçando" : state === "idle" || state === "stopped" ? "Sem Hunt" : "Verificando";
  const tone = state === "hunting" ? "good" : state === "idle" || state === "stopped" ? "error" : "warning";
  return `<span class="${tone}">Nv. ${level} · ${status}</span>`;
}

function renderValorIdleSummary(summary, session) {
  if (!summary) return `<span>${escapeHtml(statusLabels[sessionStatus(session)] || "Sessão parada")}</span>`;
  const heroes = Array.isArray(summary.heroes) && summary.heroes.length
    ? summary.heroes.map((hero) => `${escapeHtml(hero.name)} Nv. ${Number.isSafeInteger(hero.level) ? hero.level : "—"}`).join(" · ")
    : "Equipe não informada";
  const chestNames = { branco: "Branco", azul: "Azul", dourado: "Dourado", vermelho: "Vermelho", masmorra: "Masmorra" };
  const chests = Array.isArray(summary.chests)
    ? summary.chests.map((chest) => `${chestNames[chest.type] || "Baú"} ${Number.isSafeInteger(chest.count) && chest.count >= 0 ? chest.count : "—"}`).join(" · ")
    : "—";
  const status = statusPresentation(session, "valor-idle");
  return `<span class="${status.tone}">${escapeHtml(status.label)}</span><span>Equipe: ${heroes}</span><span>Baús: ${chests}</span>`;
}

function renderAccount(account, group, sessionsById) {
  const session = sessionsById.get(account.id);
  const integrationId = group.integrationId;
  const status = statusPresentation(session, integrationId);
  const stateClass = session?.status === "running" && status.tone === "good" ? "running"
    : status.tone === "warning" ? "warning"
      : status.tone === "error" ? "error" : "";
  let summary = "";
  if (integrationId === "pokeidle") summary = renderPokeIdleSummary(session?.pokeIdleSummary, session);
  else if (integrationId === "grand-line-idleverse") summary = renderGrandLineSummary(session?.grandLineSummary, session);
  else if (integrationId === "valor-idle") summary = renderValorIdleSummary(session?.valorIdleSummary, session);
  else summary = `<span class="${status.tone}">${escapeHtml(status.label)}</span>`;
  const memory = session && session.status !== "stopped" ? formatMemory(session.memoryMiB) : "0 MiB";
  return `<article class="account-row">
    <div class="account-main">
      <div class="account-title"><span class="account-dot ${stateClass}" aria-hidden="true"></span><span class="account-name">${escapeHtml(account.name)}</span></div>
      ${summary ? `<div class="account-summary">${summary}</div>` : ""}
    </div>
    <span class="account-memory" title="RAM do renderizador desta conta">${escapeHtml(memory)}</span>
  </article>`;
}

function renderGroups(runtime, hostControl) {
  const groups = Array.isArray(runtime?.groups) ? runtime.groups : [];
  const sessions = Array.isArray(runtime?.sessions) ? runtime.sessions : [];
  const sessionsById = new Map(sessions.map((session) => [session.accountId || session.id, session]));
  const accounts = groups.flatMap((group) => Array.isArray(group.accounts) ? group.accounts : []);
  const runningCount = sessions.filter((session) => session.status === "running").length;
  byId("running-count").textContent = String(runningCount).padStart(2, "0");
  byId("total-count").textContent = String(accounts.length).padStart(2, "0");
  byId("home-economy").textContent = typeof runtime?.globalEconomy === "boolean" ? runtime.globalEconomy ? "Ligada" : "Desligada" : "—";
  byId("home-economy").className = runtime?.globalEconomy === true ? "is-on" : runtime?.globalEconomy === false ? "is-off" : "";
  byId("home-memory").textContent = formatMemory(runtime?.memoryMiB);
  const localHost = runtime?.host ? hostLabel(runtime.host) : null;
  const activeHost = hostControl?.activeHost ? hostLabel(hostControl.activeHost) : null;
  byId("active-computer").textContent = activeHost && localHost && activeHost !== localHost
    ? `Padrão: ${activeHost} · painel: ${localHost}`
    : activeHost ? `Computador padrão · ${activeHost}` : localHost ? `Instalação · ${localHost}` : "";

  if (!groups.length) {
    byId("group-list").innerHTML = `<p class="empty-state">Nenhum jogo cadastrado nesta instalação.</p>`;
    return;
  }
  byId("group-list").innerHTML = groups.map((group) => {
    const groupAccounts = Array.isArray(group.accounts) ? group.accounts : [];
    const running = groupAccounts.filter((account) => sessionsById.get(account.id)?.status === "running").length;
    const accountsMarkup = groupAccounts.length
      ? groupAccounts.map((account) => renderAccount(account, group, sessionsById)).join("")
      : `<p class="empty-state">Adicione uma conta para este jogo.</p>`;
    const gameKey = group.controlKey || "";
    const executionHost = group.executionHost || hostControl?.gameHosts?.[gameKey] || hostControl?.activeHost || "ubuntu";
    const power = hostControl?.gamePower?.[gameKey];
    const powerOn = power?.enabled !== false;
    const powerDisabled = !hostControl?.connected || !hostControl.gamePower || hostControl.phase !== "active";
    const powerLabel = powerOn ? "Desligar" : "Ligar";
    const powerButton = `<button type="button" class="game-power-button" data-game-power="${escapeHtml(gameKey)}" data-enabled="${!powerOn}" aria-label="${powerLabel} ${escapeHtml(group.name)}" title="${powerLabel} ${escapeHtml(group.name)}" aria-pressed="${powerOn}"${powerDisabled ? " disabled" : ""}><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 2v10M6.3 5.8a9 9 0 1 0 11.4 0"/></svg></button>`;
    const hostButtons = ["ubuntu", "windows"].map((target) => {
      const selected = target === executionHost;
      const available = Boolean(gameKey && hostControl?.gameKeys?.ubuntu?.includes(gameKey)
        && hostControl?.gameKeys?.windows?.includes(gameKey));
      const disabled = !available || !hostControl?.connected || hostControl.phase !== "active" || selected;
      return `<button type="button" data-game-host-target="${escapeHtml(gameKey)}" data-target-host="${target}" aria-pressed="${selected}" title="Executar ${escapeHtml(group.name)} no ${hostLabel(target)}"${disabled ? " disabled" : ""}>${hostLabel(target)}</button>`;
    }).join("");
    return `<section class="game-group">
      <div class="game-heading"><h3>${escapeHtml(group.name)}</h3><div class="game-heading-controls"><span>${running}/${groupAccounts.length} · ${escapeHtml(formatMemory(group.memoryMiB))}</span><div class="game-host-buttons" role="group" aria-label="Computador do jogo ${escapeHtml(group.name)}">${hostButtons}${powerButton}</div></div></div>
      <div class="account-list">${accountsMarkup}</div>
    </section>`;
  }).join("");
}

function renderHostControl(control) {
  const summary = byId("host-summary");
  const note = byId("host-note");
  if (!control?.connected || !control.activeHost) {
    summary.textContent = "Sem conexão com o estado compartilhado.";
    note.textContent = control?.error || "Nenhum computador pode iniciar contas sem confirmar o estado.";
  } else if (control.phase === "stopping" && control.transition) {
    summary.textContent = control.transition.gameKey && !control.transition.batchId
      ? `Parando este jogo no ${hostLabel(control.transition.fromHost)}…`
      : `Parando os jogos no ${hostLabel(control.transition.fromHost)}…`;
    note.textContent = control.hosts[control.transition.fromHost]
      ? control.transition.batchId
        ? "Os jogos serão abertos um por vez depois da confirmação de cada parada."
        : "O destino só abrirá este jogo depois da confirmação de parada."
      : `Aguardando o ${hostLabel(control.transition.fromHost)} confirmar a parada; nenhuma troca automática será feita.`;
  } else if (control.phase === "starting" && control.transition) {
    summary.textContent = control.transition.gameKey && !control.transition.batchId
      ? `Abrindo este jogo no ${hostLabel(control.transition.toHost)}…`
      : `Abrindo os jogos no ${hostLabel(control.transition.toHost)}…`;
    note.textContent = control.hosts[control.transition.toHost]
      ? control.transition.batchId
        ? "A lista continua após a confirmação desta abertura."
        : "Este jogo está sendo aberto depois da parada na origem."
      : `Aguardando o Idle Francis no ${hostLabel(control.transition.toHost)} conectar; nenhum jogo será iniciado antes disso.`;
  } else {
    const allUbuntu = control.allGamesOnHost?.ubuntu ?? control.activeHost === "ubuntu";
    const allWindows = control.allGamesOnHost?.windows ?? control.activeHost === "windows";
    summary.textContent = allUbuntu || allWindows
      ? `Todos os jogos estão no ${hostLabel(allWindows ? "windows" : "ubuntu")}.`
      : "Os jogos estão distribuídos entre Windows e Ubuntu.";
    note.textContent = "Escolha o computador em cada jogo para movê-lo sozinho. Os botões em Configurações movem todos.";
  }
  for (const button of document.querySelectorAll("[data-host-target]")) {
    const target = button.dataset.hostTarget;
    const selected = control?.allGamesOnHost?.[target] ?? target === control?.activeHost;
    button.disabled = !control?.connected || control.phase !== "active" || selected;
    button.setAttribute("aria-pressed", String(selected));
  }
}

function renderSettings(runtime, hostControl) {
  const huntMode = byId("global-hunt-mode");
  huntMode.disabled = !hostControl?.connected || !hostControl?.pokeIdleAutoHuntMode;
  if (hostControl?.pokeIdleAutoHuntMode) huntMode.value = hostControl.pokeIdleAutoHuntMode;
  const economy = typeof runtime?.globalEconomy === "boolean" ? runtime.globalEconomy : null;
  byId("settings-economy").textContent = economy === null ? "Indisponível" : economy ? "Ligado" : "Desligado";
  const control = hostControl;
  const sessions = Array.isArray(runtime?.sessions) ? runtime.sessions : [];
  const runningCount = sessions.filter((session) => session.status === "running").length;
  byId("economy-note").textContent = economy === null
    ? "O estado ainda não foi recebido."
    : economy ? "Reduz o trabalho do navegador nas sessões sem foco." : "Sem redução geral de trabalho para sessões sem foco.";
  byId("settings-memory").textContent = formatMemory(runtime?.memoryMiB);
  const windowsActive = control?.activeHost === "windows" && control.phase === "active";
  byId("memory-note").textContent = runtime?.memoryMiB === null || runtime?.memoryMiB === undefined
    ? "Não foi possível medir todos os renderizadores ativos do Ubuntu."
    : windowsActive
      ? `Medição local do Ubuntu · ${runningCount} contas abertas aqui. O painel não recebe telemetria de RAM do Windows.`
      : `Working set dos renderizadores de jogo no Ubuntu · ${runningCount} contas com página aberta.`;
}

function notificationSupportAvailable() {
  return window.isSecureContext && "Notification" in window && "serviceWorker" in navigator
    && "PushManager" in window;
}

function decodeVapidPublicKey(value) {
  let base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  while (base64.length % 4) base64 += "=";
  return Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
}

let mobileSubscriptionSynced = false;

async function syncMobileSubscription(subscription) {
  const response = await fetch("/api/notifications/subscription", {
    method: "POST", cache: "no-store", credentials: "same-origin",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ subscription: subscription.toJSON() }),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Não foi possível ativar as notificações.");
  mobileSubscriptionSynced = true;
}

async function fetchNotificationConfig() {
  const response = await fetch("/api/notifications/config", { cache: "no-store", credentials: "same-origin" });
  const config = await response.json();
  if (!response.ok) throw new Error(config.error || "Não foi possível consultar os avisos do celular.");
  return config;
}

async function refreshNotificationControl() {
  const button = byId("notification-toggle");
  const status = byId("notification-status");
  button.disabled = true;
  if (!notificationSupportAvailable()) {
    status.textContent = "Este navegador não oferece notificações push para o painel.";
    button.textContent = "Indisponível";
    return;
  }
  try {
    const config = await fetchNotificationConfig();
    if (!config.available || typeof config.publicKey !== "string") {
      status.textContent = "O servidor ainda não está configurado para enviar notificações.";
      button.textContent = "Indisponível";
      return;
    }
    const registration = await navigator.serviceWorker.getRegistration("/");
    const subscription = await registration?.pushManager.getSubscription();
    if (subscription) {
      await syncMobileSubscription(subscription);
      status.textContent = "Ativas neste celular. Os avisos chegam mesmo com o painel fechado.";
      button.textContent = "Desativar neste celular";
      button.disabled = false;
      return;
    }
    mobileSubscriptionSynced = false;
    if (Notification.permission === "denied") {
      status.textContent = "A permissão está bloqueada no navegador. Altere a permissão do site para ativar os avisos.";
      button.textContent = "Permissão bloqueada";
      return;
    }
    status.textContent = "Receba avisos do PokéIdle e do Grand Line mesmo com o painel fechado.";
    button.textContent = "Ativar neste celular";
    button.disabled = false;
  } catch (error) {
    status.textContent = error instanceof Error ? error.message : "Não foi possível consultar os avisos.";
    button.textContent = "Tentar novamente";
    button.disabled = false;
  }
}

async function toggleMobileNotifications() {
  const button = byId("notification-toggle");
  const status = byId("notification-status");
  button.disabled = true;
  try {
    const config = await fetchNotificationConfig();
    if (!config.available || typeof config.publicKey !== "string") throw new Error("O servidor ainda não está configurado para enviar notificações.");
    let registration = await navigator.serviceWorker.getRegistration("/");
    let subscription = await registration?.pushManager.getSubscription();
    if (subscription && !mobileSubscriptionSynced) {
      await syncMobileSubscription(subscription);
      status.textContent = "Notificações ativadas neste celular.";
      await refreshNotificationControl();
      return;
    }
    if (subscription) {
      const response = await fetch("/api/notifications/subscription", {
        method: "DELETE", cache: "no-store", credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ endpoint: subscription.endpoint }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Não foi possível remover este celular.");
      await subscription.unsubscribe();
      mobileSubscriptionSynced = false;
      status.textContent = "Notificações desativadas neste celular.";
      await refreshNotificationControl();
      return;
    }

    if (Notification.permission !== "granted") {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") throw new Error(permission === "denied"
        ? "A permissão foi bloqueada. Altere a permissão do site no navegador para ativar os avisos."
        : "A permissão de notificações não foi concedida.");
    }
    registration = await navigator.serviceWorker.register("/service-worker.js", { scope: "/" });
    await navigator.serviceWorker.ready;
    subscription = await registration.pushManager.getSubscription()
      ?? await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: decodeVapidPublicKey(config.publicKey),
      });
    await syncMobileSubscription(subscription);
    status.textContent = "Notificações ativadas neste celular.";
    await refreshNotificationControl();
  } catch (error) {
    status.textContent = error instanceof Error ? error.message : "Não foi possível atualizar as notificações.";
    button.disabled = false;
    button.textContent = "Tentar novamente";
  }
}

function showSettings(show) {
  byId("home-screen").hidden = show;
  byId("settings-screen").hidden = !show;
  byId("page-title").textContent = show ? "Configurações" : "Início";
  const navigation = byId("open-settings");
  navigation.setAttribute("aria-label", show ? "Voltar ao menu" : "Abrir Configurações");
  navigation.innerHTML = show
    ? `<span class="nav-arrow" aria-hidden="true">←</span><span>Voltar</span>`
    : `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6.3 1.5h3.4l.4 1.7 1.3.8 1.7-.4 1.7 3-1.3 1.2v1.5l1.3 1.2-1.7 3-1.7-.4-1.3.8-.4 1.7H6.3l-.4-1.7-1.3-.8-1.7.4-1.7-3 1.3-1.2V7.8L1.2 6.6l1.7-3 1.7.4 1.3-.8.4-1.7Z"/><circle cx="8" cy="8.5" r="2.1"/></svg><span>Configurações</span>`;
  window.scrollTo({ top: 0, behavior: "smooth" });
  if (show) void refreshNotificationControl();
}

let latestRuntime = null;
let latestHostControl = null;
let refreshTimer;
let reloadPending = false;

function renderReloadState(control) {
  const button = byId("reload-all-accounts");
  if (reloadPending && control?.error) {
    reloadPending = false;
    byId("reload-note").textContent = "A troca não terminou: " + control.error;
  } else if (reloadPending && control?.phase === "active" && control.activeHost === "ubuntu") {
    reloadPending = false;
    byId("reload-note").textContent = "Ubuntu ativo; as contas foram reabertas. Confira os estados e faça login no Ubuntu se alguma página pedir autenticação.";
  }
  button.disabled = reloadPending || !control?.connected || control.phase !== "active" || !control.activeHost;
  button.textContent = reloadPending ? "Aguardando Ubuntu…" : "Retomar no Ubuntu";
}

function renderSnapshot(snapshot) {
  latestRuntime = snapshot.runtime;
  latestHostControl = snapshot.hostControl;
  renderGroups(latestRuntime, latestHostControl);
  renderHostControl(latestHostControl);
  renderSettings(latestRuntime, latestHostControl);
  renderReloadState(latestHostControl);
}

async function refresh() {
  try {
    const response = await fetch("/api/status", { cache: "no-store", credentials: "same-origin" });
    if (!response.ok) throw new Error(response.status === 403 ? "Acesse com a conta autorizada na sua rede Tailscale." : "O Ubuntu não respondeu. Tente novamente.");
    const snapshot = await response.json();
    byId("connection").textContent = "Ubuntu conectado";
    byId("connection").parentElement.dataset.state = "connected";
    byId("error").textContent = "";
    renderSnapshot(snapshot);
  } catch (error) {
    byId("connection").textContent = "Sem conexão";
    byId("connection").parentElement.dataset.state = "offline";
    byId("error").textContent = error instanceof Error ? error.message : String(error);
  } finally {
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(() => { void refresh(); }, 5000);
  }
}

byId("open-settings").addEventListener("click", () => showSettings(byId("settings-screen").hidden));
byId("notification-toggle").addEventListener("click", () => { void toggleMobileNotifications(); });

byId("global-hunt-mode").addEventListener("change", async () => {
  try {
    const response = await fetch("/api/host-control/hunt", {
      method: "POST", credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ mode: byId("global-hunt-mode").value }),
    });
    const status = await response.json();
    if (!response.ok) throw new Error(status.error || "Não foi possível salvar o critério.");
    latestHostControl = status;
    renderSettings(latestRuntime, status);
  } catch (error) {
    byId("error").textContent = error instanceof Error ? error.message : String(error);
    renderSettings(latestRuntime, latestHostControl);
  }
});

byId("reload-all-accounts").addEventListener("click", async () => {
  if (!latestHostControl?.connected || latestHostControl.phase !== "active") return;
  const allGamesOnUbuntu = latestHostControl.allGamesOnHost?.ubuntu ?? latestHostControl.activeHost === "ubuntu";
  const message = allGamesOnUbuntu
    ? "Recarregar todas as contas do Ubuntu? As páginas abertas serão atualizadas e as paradas serão abertas. Isso pode interromper ações ainda não salvas. O login feito no celular não é copiado para o Ubuntu."
    : "Mover todos os jogos para Ubuntu? Cada jogo será fechado no computador atual antes de o Ubuntu abrir as contas locais. Isso pode interromper ações ainda não salvas. O login feito no celular não é copiado para o Ubuntu.";
  if (!window.confirm(message)) return;
  const button = byId("reload-all-accounts");
  button.disabled = true;
  button.textContent = "Enviando comando…";
  byId("reload-note").textContent = "Solicitando a troca segura para Ubuntu…";
  try {
    const response = await fetch("/api/accounts/reload-all", {
      method: "POST",
      cache: "no-store",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ confirmed: true }),
    });
    const result = await response.json();
    if (!response.ok && response.status !== 202) throw new Error(result.error || "Não foi possível recarregar as contas.");
    latestHostControl = result.hostControl || latestHostControl;
    if (result.mode === "switching") {
      reloadPending = true;
      byId("reload-note").textContent = "Aguardando o computador atual confirmar a parada. O Ubuntu abrirá todas as contas depois.";
    } else {
      const failures = Array.isArray(result.failed) ? result.failed : [];
      const reloaded = Number(result.reloaded) || 0;
      const started = Number(result.started) || 0;
      byId("reload-note").textContent = failures.length
        ? reloaded + " páginas recarregadas, " + started + " contas abertas. Verifique: " + failures.join(", ") + "."
        : reloaded + " páginas recarregadas e " + started + " contas abertas no Ubuntu.";
    }
    renderHostControl(latestHostControl);
    renderSettings(latestRuntime, latestHostControl);
    renderReloadState(latestHostControl);
    byId("error").textContent = "";
    void refresh();
  } catch (error) {
    byId("reload-note").textContent = "O comando não foi concluído.";
    byId("error").textContent = error instanceof Error ? error.message : String(error);
    renderReloadState(latestHostControl);
  }
});

byId("group-list").addEventListener("click", (event) => {
  const powerButton = event.target instanceof Element ? event.target.closest("[data-game-power]") : null;
  if (powerButton) {
    event.preventDefault();
    event.stopPropagation();
    void (async () => {
      try {
        const response = await fetch("/api/host-control/power", {
          method: "POST", cache: "no-store", credentials: "same-origin",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ gameKey: powerButton.dataset.gamePower, enabled: powerButton.dataset.enabled === "true" }),
        });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || "Não foi possível alterar a energia deste jogo.");
        latestHostControl = payload;
        byId("error").textContent = "";
        await refresh();
      } catch (error) {
        byId("error").textContent = error instanceof Error ? error.message : String(error);
      }
    })();
    return;
  }
  const button = event.target instanceof Element ? event.target.closest("[data-game-host-target]") : null;
  if (!button) return;
  event.preventDefault();
  event.stopPropagation();
  const gameKey = button.dataset.gameHostTarget;
  const target = button.dataset.targetHost;
  if (!gameKey || (target !== "windows" && target !== "ubuntu")) return;
  const group = latestRuntime?.groups?.find((item) => item.controlKey === gameKey);
  const source = group?.executionHost || latestHostControl?.gameHosts?.[gameKey] || latestHostControl?.activeHost;
  if (!group || !source || source === target) return;
  if (!window.confirm(`Mover ${group.name} de ${hostLabel(source)} para ${hostLabel(target)}? As contas desse jogo param na origem antes de abrir no destino. Os outros jogos continuam onde estão.`)) return;
  void (async () => {
    try {
      const response = await fetch("/api/host-control/game", {
        method: "POST",
        cache: "no-store",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ gameKey, target }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Não foi possível mover este jogo.");
      latestHostControl = payload;
      renderHostControl(payload);
      byId("error").textContent = "";
      void refresh();
    } catch (error) {
      byId("error").textContent = error instanceof Error ? error.message : String(error);
    }
  })();
});

for (const button of document.querySelectorAll("[data-host-target]")) {
  button.addEventListener("click", async () => {
    const target = button.dataset.hostTarget;
    if (target !== "windows" && target !== "ubuntu") return;
    try {
      const response = await fetch("/api/status", { cache: "no-store", credentials: "same-origin" });
      if (!response.ok) throw new Error("Não foi possível confirmar o computador ativo.");
      const snapshot = await response.json();
      const control = snapshot.hostControl;
      if (!control?.connected || !control.activeHost || control.allGamesOnHost?.[target]) return;
      if (!window.confirm(`Mover todos os jogos para ${hostLabel(target)}? Cada jogo vai parar no computador de origem antes de abrir no destino. Os jogos sem cadastro correspondente no destino impedem a troca.`)) return;
      const result = await fetch("/api/host-control/switch", {
        method: "POST",
        cache: "no-store",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ target }),
      });
      const payload = await result.json();
      if (!result.ok) throw new Error(payload.error || "Não foi possível iniciar a troca.");
      latestHostControl = payload;
      renderHostControl(payload);
      renderSettings(latestRuntime, latestHostControl);
      byId("error").textContent = "";
      void refresh();
    } catch (error) {
      byId("error").textContent = error instanceof Error ? error.message : String(error);
    }
  });
}

void refresh();
