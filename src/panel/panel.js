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

function renderPokeIdleSummary(summary, session, autoHuntMode = "xp") {
  if (!summary) {
    const status = statusPresentation(session, "pokeidle");
    return `<span class="pokeidle-summary-huntline">
      <span class="pokeidle-hunt-indicator inactive" aria-hidden="true"></span>
      <span class="pokeidle-hunt-fallback">${escapeHtml(status.label)}</span>
    </span>`;
  }
  const state = pokeIdleState(session);
  const status = statusPresentation(session, "pokeidle");
  const isOutlandHunt = autoHuntMode === "outland";
  const ultraBalls = Number.isSafeInteger(summary.ultraBalls) && summary.ultraBalls >= 0 ? summary.ultraBalls : 0;
  const goldenPotions = Number.isSafeInteger(summary.goldenPotions) && summary.goldenPotions >= 0 ? summary.goldenPotions : 0;
  const statusText = state === "hunting" ? "Caçando"
    : state === "stopped" ? "Sessão parada"
      : status.label;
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
  const rareDrops = Array.isArray(summary.rareDrops) && summary.rareDrops.length
    ? summary.rareDrops.map((drop) => `${drop.count}× ${escapeHtml(drop.name)}`).join(" · ")
    : "nenhum drop raro";
  return `<span class="pokeidle-summary-huntline">
      ${huntIndicatorMarkup}
      ${activePokemon || `<span class="pokeidle-hunt-fallback">${escapeHtml(statusText)}</span>`}${huntDuration ? `<span class="pokeidle-hunt-duration">· ${huntDuration}</span>` : ""}
    </span>
    <span class="pokeidle-inventory-line${hasLowInventory ? " low-stock" : ""}"${hasLowInventory ? " title=\"Estoque abaixo de 1.000; compre mais.\"" : ""}>Pokébolas: ${ultraBalls} · Poções: ${goldenPotions}</span>
    ${isOutlandHunt ? "" : `<span>Shiny: ${Number(summary.shiniesSeen) || 0}/${Number(summary.shiniesCaught) || 0}</span>`}
    ${best ? `<span>${best}</span>` : ""}
    ${isOutlandHunt ? `<span>Drops raros: ${rareDrops}</span>` : ""}`;
}

function renderGrandLineSummary(summary, session) {
  const state = grandLineState(session);
  const level = Number.isSafeInteger(summary?.accountLevel) ? summary.accountLevel : "—";
  const status = state === "hunting" ? "Caçando" : state === "idle" || state === "stopped" ? "Sem Hunt" : "Verificando";
  const tone = state === "hunting" ? "good" : state === "idle" || state === "stopped" ? "error" : "warning";
  const missions = Array.isArray(summary?.missions) ? summary.missions.slice(0, 20) : [];
  const allMissionsClaimed = missions.length > 0 && missions.every((mission) => mission?.done === true && mission?.rewardCollected === true);
  const missionLines = allMissionsClaimed
    ? '<span class="grandline-missions-complete">Todas as missões estão completas.</span>'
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
        ? `<span class="grandline-mission-icons">${completionIndicator}${rewardAlert}</span>`
        : `: ${progress} · ${missionStatus}`;
      return `<span class="grandline-mission ${doneClass}"><strong>${escapeHtml(label)}</strong>${details}</span>`;
    }).join("")
    : `<span class="grandline-missions-empty">Missões não observadas</span>`;
  return `<span class="${tone}">Nv. ${level} · ${status}</span>${missionLines}`;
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
  if (integrationId === "pokeidle") summary = renderPokeIdleSummary(session?.pokeIdleSummary, session, account.autoHuntMode);
  else if (integrationId === "grand-line-idleverse") summary = renderGrandLineSummary(session?.grandLineSummary, session);
  else if (integrationId === "valor-idle") summary = renderValorIdleSummary(session?.valorIdleSummary, session);
  else summary = `<span class="${status.tone}">${escapeHtml(status.label)}</span>`;
  const memory = session && session.status !== "stopped" ? formatMemory(session.memoryMiB) : "0 MiB";
  const accountLevel = integrationId === "pokeidle" && Number.isSafeInteger(session?.pokeIdleSummary?.trainerLevel)
    ? `<span class="account-level">Nv. ${session.pokeIdleSummary.trainerLevel}</span>` : "";
  return `<article class="account-row">
    <div class="account-main">
      <div class="account-title"><span class="account-dot ${stateClass}" aria-hidden="true"></span><span class="account-name">${escapeHtml(account.name)}</span>${accountLevel}</div>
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
    summary.textContent = control.transition.gameKey
      ? `Parando este jogo no ${hostLabel(control.transition.fromHost)}…`
      : `Parando os jogos no ${hostLabel(control.transition.fromHost)}…`;
    note.textContent = control.hosts[control.transition.fromHost]
      ? "O destino só abrirá este jogo depois da confirmação de parada."
      : `Aguardando o ${hostLabel(control.transition.fromHost)} confirmar a parada; nenhum jogo será iniciado no destino.`;
  } else if (control.phase === "starting" && control.transition) {
    summary.textContent = `Abrindo o jogo no ${hostLabel(control.transition.toHost)}…`;
    note.textContent = control.hosts[control.transition.toHost]
      ? "Este jogo está sendo aberto depois da parada na origem."
      : `Aguardando o Idle Francis no ${hostLabel(control.transition.toHost)} conectar; o jogo permanece parado.`;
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
  const testButton = byId("notification-test");
  const status = byId("notification-status");
  button.disabled = true;
  testButton.hidden = true;
  testButton.disabled = true;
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
      status.textContent = "Ativas neste celular. Use Enviar teste para confirmar a entrega.";
      button.textContent = "Desativar neste celular";
      button.disabled = false;
      testButton.hidden = false;
      testButton.disabled = false;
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
    mobileSubscriptionSynced = false;
    status.textContent = error instanceof Error ? error.message : "Não foi possível consultar os avisos.";
    button.textContent = "Tentar novamente";
    button.disabled = false;
  }
}

async function toggleMobileNotifications() {
  const button = byId("notification-toggle");
  const testButton = byId("notification-test");
  const status = byId("notification-status");
  button.disabled = true;
  testButton.disabled = true;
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
    mobileSubscriptionSynced = false;
    status.textContent = error instanceof Error ? error.message : "Não foi possível atualizar as notificações.";
    button.disabled = false;
    button.textContent = "Tentar novamente";
  }
}

async function sendMobileNotificationTest() {
  const button = byId("notification-test");
  const status = byId("notification-status");
  button.disabled = true;
  status.textContent = "Enviando a notificação de teste…";
  try {
    const registration = await navigator.serviceWorker.getRegistration("/");
    const subscription = await registration?.pushManager.getSubscription();
    if (!subscription) throw new Error("Ative as notificações neste celular antes de enviar o teste.");
    if (!mobileSubscriptionSynced) await syncMobileSubscription(subscription);
    const response = await fetch("/api/notifications/test", {
      method: "POST", cache: "no-store", credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ endpoint: subscription.endpoint }),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Não foi possível enviar o teste.");
    status.textContent = "Solicitação de teste enviada. Confira as notificações do celular.";
  } catch (error) {
    status.textContent = error instanceof Error ? error.message : "Não foi possível enviar o teste.";
  } finally {
    button.disabled = false;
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

function renderSnapshot(snapshot) {
  latestRuntime = snapshot.runtime;
  latestHostControl = snapshot.hostControl;
  renderGroups(latestRuntime, latestHostControl);
  renderHostControl(latestHostControl);
  renderSettings(latestRuntime, latestHostControl);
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
byId("notification-test").addEventListener("click", () => { void sendMobileNotificationTest(); });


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

void refresh();
