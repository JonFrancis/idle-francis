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

function renderPokeIdleSummary(summary, session) {
  if (!summary) return `<span>${escapeHtml(statusPresentation(session, "pokeidle").label)}</span>`;
  const state = pokeIdleState(session);
  const status = statusPresentation(session, "pokeidle");
  const level = Number.isSafeInteger(summary.trainerLevel) ? summary.trainerLevel : "—";
  const activePokemon = summary.activePokemon?.name ? ` · ${escapeHtml(summary.activePokemon.name)}` : "";
  const best = summary.bestPokemon
    ? `Destaque: ${summary.bestPokemon.shiny ? "✦ " : ""}${escapeHtml(summary.bestPokemon.name)}${summary.bestPokemon.note == null ? "" : ` · nota ${summary.bestPokemon.note.toLocaleString("pt-BR", { maximumFractionDigits: 3 })}`}`
    : "Destaque: nenhuma captura nesta sessão";
  const rareDrops = Array.isArray(summary.rareDrops) && summary.rareDrops.length
    ? summary.rareDrops.map((drop) => `${drop.count}× ${escapeHtml(drop.name)}`).join(" · ")
    : "nenhum drop raro";
  const safeStatus = state === "hunting" ? "good" : state === "idle" || state === "outside" || state === "disconnected" ? status.tone : "warning";
  return `<span class="${safeStatus}">${escapeHtml(status.label)}${activePokemon}</span>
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
  return `<span>Equipe: ${heroes}</span><span>Baús: ${chests}</span>`;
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
  const memory = session && session.status !== "stopped" ? formatMemory(session.memoryMiB) : "0 MiB";
  return `<article class="account-row">
    <div class="account-main">
      <div class="account-title"><span class="account-dot ${stateClass}" aria-hidden="true"></span><span class="account-name">${escapeHtml(account.name)}</span><span class="account-status ${status.tone}">${escapeHtml(status.label)}</span></div>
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
    ? `Ativo: ${activeHost} · lista local: ${localHost}`
    : activeHost ? `Computador ativo · ${activeHost}` : localHost ? `Instalação · ${localHost}` : "";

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
    return `<section class="game-group">
      <div class="game-heading"><h3>${escapeHtml(group.name)}</h3><span>${running}/${groupAccounts.length} · ${escapeHtml(formatMemory(group.memoryMiB))}</span></div>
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
    summary.textContent = `Parando as sessões no ${hostLabel(control.transition.fromHost)}…`;
    note.textContent = control.hosts[control.transition.fromHost]
      ? "O destino só abrirá contas após a confirmação de parada."
      : `Aguardando o ${hostLabel(control.transition.fromHost)} confirmar a parada; nenhuma troca automática será feita.`;
  } else if (control.phase === "starting" && control.transition) {
    summary.textContent = `Computador selecionado: ${hostLabel(control.activeHost)}.`;
    note.textContent = control.hosts[control.activeHost]
      ? "As contas locais estão sendo abertas no computador selecionado."
      : `Aguardando o Idle Francis no ${hostLabel(control.activeHost)} iniciar; nenhuma sessão está rodando.`;
  } else {
    summary.textContent = `Ativo: ${hostLabel(control.activeHost)}.`;
    note.textContent = control.hosts[control.activeHost]
      ? "O computador ativo está conectado ao controle privado."
      : `O ${hostLabel(control.activeHost)} não está conectado; nenhuma troca será forçada.`;
  }
  for (const button of document.querySelectorAll("[data-host-target]")) {
    const target = button.dataset.hostTarget;
    button.disabled = !control?.connected || control.phase !== "active" || target === control.activeHost;
    button.setAttribute("aria-pressed", String(target === control?.activeHost));
  }
}

function renderSettings(runtime, hostControl) {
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

byId("reload-all-accounts").addEventListener("click", async () => {
  if (!latestHostControl?.connected || latestHostControl.phase !== "active") return;
  const message = latestHostControl.activeHost === "ubuntu"
    ? "Recarregar todas as contas do Ubuntu? As páginas abertas serão atualizadas e as paradas serão abertas. Isso pode interromper ações ainda não salvas. O login feito no celular não é copiado para o Ubuntu."
    : "Trocar o computador ativo para Ubuntu? As sessões abertas no Windows serão fechadas; o Ubuntu abrirá todas as contas. Isso pode interromper ações ainda não salvas. O login feito no celular não é copiado para o Ubuntu.";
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

for (const button of document.querySelectorAll("[data-host-target]")) {
  button.addEventListener("click", async () => {
    const target = button.dataset.hostTarget;
    if (target !== "windows" && target !== "ubuntu") return;
    try {
      const response = await fetch("/api/status", { cache: "no-store", credentials: "same-origin" });
      if (!response.ok) throw new Error("Não foi possível confirmar o computador ativo.");
      const snapshot = await response.json();
      const control = snapshot.hostControl;
      if (!control?.connected || !control.activeHost || target === control.activeHost) return;
      if (!window.confirm(`Trocar as sessões de ${hostLabel(control.activeHost)} para ${hostLabel(target)}? O computador atual fechará as páginas antes de o destino abrir as contas. Se o destino estiver offline, as sessões aguardarão.`)) return;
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
