const byId = (id) => document.getElementById(id);
const groupList = byId("group-list");
const welcome = byId("welcome");
const gameView = byId("game-view");
const emptyGroups = byId("empty-groups");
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
let localHost = null;
let hostControlStatus = null;
let extensions = [];
let extensionSessions = [];
let settingsOpen = false;
let settingsTab = "general";
let extensionGroupId = null;
const ROTOM_SNIPER_EXTENSION_ID = "olccbpdjdkbfgondiiaicmlifhbcggmk";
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

function canOpenGameSessions() {
  return Boolean(hostControlStatus?.connected && hostControlStatus.phase === "active"
    && hostControlStatus.activeHost === localHost);
}

function renderHostControl() {
  const summary = byId("host-control-summary");
  const note = byId("host-control-note");
  const status = hostControlStatus;
  if (!status?.connected || !status.activeHost) {
    summary.textContent = "Sem conexão com o controle privado do Ubuntu.";
    note.textContent = status?.error || "As sessões não serão abertas até o controle responder.";
  } else if (status.phase === "stopping" && status.transition) {
    summary.textContent = `Parando as sessões no ${hostLabel(status.transition.fromHost)}…`;
    note.textContent = status.hosts[status.transition.fromHost]
      ? "O próximo computador só inicia depois da confirmação de parada."
      : `Aguardando o ${hostLabel(status.transition.fromHost)} confirmar a parada; nenhum host novo iniciará.`;
  } else if (status.phase === "starting" && status.transition) {
    summary.textContent = `Computador selecionado: ${hostLabel(status.activeHost)}.`;
    note.textContent = status.hosts[status.activeHost]
      ? "As contas locais estão sendo abertas no computador selecionado."
      : `Aguardando o Idle Francis no ${hostLabel(status.activeHost)} iniciar; nenhuma sessão está rodando.`;
  } else {
    summary.textContent = `Ativo: ${hostLabel(status.activeHost)}.`;
    note.textContent = status.activeHost === localHost
      ? "Este computador pode abrir as contas de jogo."
      : "Este computador está inativo. As contas permanecem apenas nesta instalação.";
  }

  for (const button of document.querySelectorAll("[data-host-target]")) {
    const target = button.dataset.hostTarget;
    button.disabled = !status?.connected || status.phase !== "active" || target === status.activeHost;
    button.setAttribute("aria-pressed", String(target === status?.activeHost));
  }
}

function renderGroups() {
  groupList.replaceChildren();
  const runningAccounts = new Set(sessions.filter((session) => session.status === "running").map((session) => session.accountId));
  for (const group of groups) {
    const runningCount = group.accounts.filter((account) => runningAccounts.has(account.id)).length;
    const button = document.createElement("button");
    button.type = "button";
    button.className = `group-item${group.id === selectedGroupId ? " selected" : ""}`;
    button.setAttribute("aria-label", `${group.name}: ${runningCount} de ${group.accounts.length} contas rodando`);
    button.title = `${runningCount} de ${group.accounts.length} contas com a página aberta neste aplicativo.`;
    button.addEventListener("click", () => runAction(async () => {
      selectedGroupId = group.id;
      settingsOpen = false;
      selectedAccountId = await window.idleFrancis.selectGroup(group.id);
      render();
    }));
    const icon = document.createElement("span");
    icon.className = `group-icon${runningCount > 0 ? " has-running" : ""}`;
    icon.textContent = group.name.slice(0, 1).toUpperCase();
    const label = document.createElement("span");
    label.className = "group-label";
    label.textContent = group.name;
    const count = document.createElement("span");
    count.className = `group-count${runningCount > 0 ? " running" : ""}`;
    count.textContent = group.accounts.length === 0 ? "0 contas" : `${runningCount}/${group.accounts.length} rodando`;
    const details = document.createElement("span");
    details.className = "group-details";
    details.append(label, count);
    button.append(icon, details);
    groupList.append(button);
  }
}

const POKEBALLS_PROMOTION_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;

function renderPokeballsPromotion(group, account) {
  if (group.integration?.id !== "pokeidle") return null;

  const row = document.createElement("div");
  row.className = "account-promotion-row";
  const status = document.createElement("span");
  status.className = "account-promotion-status";
  const purchasedAt = Date.parse(account.pokeBallsPromotionPurchasedAt ?? "");
  const hasPurchase = Number.isFinite(purchasedAt);
  const eligibleAt = hasPurchase ? purchasedAt + POKEBALLS_PROMOTION_COOLDOWN_MS : null;
  const remaining = eligibleAt === null ? 0 : eligibleAt - Date.now();
  const coolingDown = remaining > 0;

  if (coolingDown) {
    const days = Math.floor(remaining / (24 * 60 * 60 * 1000));
    const hours = Math.floor((remaining % (24 * 60 * 60 * 1000)) / (60 * 60 * 1000));
    status.textContent = `Próxima promoção em ${days}d ${hours}h`;
  } else if (hasPurchase) {
    status.textContent = `Prazo estimado passou; confira no jogo`;
  } else {
    status.textContent = "Sem compra registrada; confira no jogo";
  }
  status.title = "Lembrete manual por conta. A previsão usa 7 dias desde a data registrada, fica nesta instalação e não compra Pokébolas.";

  const button = document.createElement("button");
  button.type = "button";
  button.className = `promotion-button ${coolingDown ? "secondary-button" : "primary-button"}`;
  button.textContent = coolingDown ? "Limpar data" : "Marcar compra";
  button.title = coolingDown
    ? "Apagar a data registrada se ela estiver incorreta."
    : "Registrar manualmente uma compra já feita nesta conta; o app não compra itens.";
  button.setAttribute("aria-label", `${coolingDown ? "Limpar data da compra semanal de Pokébolas para" : "Marcar compra semanal de Pokébolas para"} ${account.name}`);
  button.addEventListener("click", () => runAction(async () => {
    if (coolingDown) {
      if (!window.confirm(`Apagar a data registrada para ${account.name}? O lembrete deixará de mostrar a contagem regressiva.`)) return;
      await window.idleFrancis.setPokeBallsPromotionPurchased(group.id, account.id, false);
    } else {
      if (!window.confirm(`Você já comprou a promoção semanal de Pokébolas nesta conta? O Idle Francis só registrará a data; não fará a compra no jogo.`)) return;
      await window.idleFrancis.setPokeBallsPromotionPurchased(group.id, account.id, true);
    }
    await refresh();
  }));

  row.append(status, button);
  return row;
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
    identity.disabled = !running && !canOpenGameSessions();
    identity.title = selected ? "Esta conta está em exibição" : running ? "Clique para selecionar esta conta" : "Clique para abrir esta conta";
    const icon = document.createElement("span");
    icon.className = "account-icon";
    icon.textContent = account.name.slice(0, 1).toUpperCase();
    const copy = document.createElement("span");
    const title = document.createElement("strong");
    title.textContent = account.name;
    const status = document.createElement("span");
    status.className = `account-status${running ? " running" : ""}`;
    status.textContent = selected && running ? "Em exibição" : ({ running: "Página aberta", starting: "Abrindo…", stopping: "Fechando…", failed: "Falha ao abrir" })[session?.status] || "Sessão parada";
    status.title = session?.error || "Página aberta não confirma login ou conexão com o servidor do jogo.";
    copy.append(title, status);
    identity.append(icon, copy);

    const contents = document.createElement("div");
    contents.className = "account-card-content";
    contents.append(identity);
    const promotion = renderPokeballsPromotion(group, account);
    if (promotion) contents.append(promotion);

    const actions = document.createElement("div");
    actions.className = "account-actions";
    const selectAccount = () => runAction(async () => {
      await window.idleFrancis.startAccount(group.id, account.id);
      await refresh();
    });
    identity.addEventListener("click", selectAccount);
    card.addEventListener("click", (event) => {
      if (event.target instanceof Element && event.target.closest("button, input, select, label")) return;
      selectAccount();
    });
    const renameButton = document.createElement("button");
    renameButton.type = "button";
    renameButton.className = "icon-button";
    renameButton.title = `Renomear ${account.name}`;
    renameButton.textContent = "✎";
    renameButton.addEventListener("click", () => runAction(async () => {
      openAccountDialog(group.id, account);
    }));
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
    actions.append(renameButton, deleteButton);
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
  const state = JSON.stringify([groups, sessions, selectedGroupId, selectedAccountId, globalEconomy, localHost, hostControlStatus, extensions, extensionSessions, settingsOpen, settingsTab, extensionGroupId, Math.floor(Date.now() / 60_000)]);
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
  renderGroups();
  byId("open-settings").setAttribute("aria-pressed", String(settingsOpen));
  byId("settings-view").hidden = !settingsOpen;
  const group = groups.find((item) => item.id === selectedGroupId);
  byId("group-actions").hidden = settingsOpen || !group;
  welcome.hidden = settingsOpen || groups.length > 0;
  gameView.hidden = settingsOpen || !group;
  emptyGroups.hidden = settingsOpen || groups.length === 0 || Boolean(group);
  if (settingsOpen) {
    renderSettings();
    return;
  }
  if (!group) return;
  const integrationCount = group.integration
    ? groups.filter((item) => item.integration?.id === group.integration.id).reduce((sum, item) => sum + item.accounts.length, 0)
    : 0;
  byId("new-account").disabled = group.integration?.accountLimit !== undefined && integrationCount >= group.integration.accountLimit;
  byId("new-account").textContent = byId("new-account").disabled ? "Limite de contas" : "＋ Conta";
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
  localHost = runtime.host;
  hostControlStatus = runtime.hostControl ?? await window.idleFrancis.getHostControlSnapshot();
  renderHostControl();
  groups = library.groups;
  sessions = library.sessions;
  extensions = extensionSnapshot.extensions;
  extensionSessions = extensionSnapshot.sessions;
  selectedAccountId = library.selectedAccountId;
  globalEconomy = library.globalEconomy;
  if (!groups.some((group) => group.id === selectedGroupId)) {
    selectedGroupId = groups[0]?.id ?? null;
  }
  if (selectedGroupId) selectedAccountId = await window.idleFrancis.selectGroup(selectedGroupId);
  else selectedAccountId = null;
  render();
}

function renderSettings() {
  for (const tabButton of document.querySelectorAll("[data-settings-tab]")) {
    const selected = tabButton.dataset.settingsTab === settingsTab;
    tabButton.setAttribute("aria-pressed", String(selected));
    byId(`settings-panel-${tabButton.dataset.settingsTab}`).hidden = !selected;
  }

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
  const note = byId("account-rule-note");
  note.hidden = Boolean(account) || !group?.integration?.accountRuleNote;
  if (!note.hidden) {
    const count = groups.filter((item) => item.integration?.id === group.integration.id).reduce((sum, item) => sum + item.accounts.length, 0);
    note.textContent = `${group.integration.name}: até ${group.integration.accountLimit} contas. Você tem ${count} cadastradas aqui. ${group.integration.accountRuleNote} Conte também contas fora do app.`;
  }
  accountDialog.showModal();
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
byId("open-channels").addEventListener("click", () => runAction(() => window.idleFrancis.openChannels()));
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
    if (target === hostControlStatus?.activeHost || !hostControlStatus?.connected) return;
    const current = hostLabel(hostControlStatus.activeHost);
    const next = hostLabel(target);
    if (!window.confirm(`Trocar as sessões de ${current} para ${next}? O computador atual fechará as páginas de jogo antes de o destino abrir as contas. Se o destino estiver offline, as sessões aguardarão.`)) return;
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
byId("welcome-new-group").addEventListener("click", () => openGroupDialog());
byId("economy-toggle").addEventListener("click", () => runAction(async () => {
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
byId("edit-group").addEventListener("click", () => openGroupDialog(groups.find((group) => group.id === selectedGroupId)));
byId("new-account").addEventListener("click", () => {
  openAccountDialog(selectedGroupId);
});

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
  runAction(async () => {
    try {
      if (editingAccountId) await window.idleFrancis.renameAccount(accountDialogGroupId, editingAccountId, name);
      else await window.idleFrancis.createAccount(accountDialogGroupId, name);
      accountDialog.close();
      await refresh();
    } catch (error) {
      byId("account-error").textContent = error instanceof Error ? error.message : String(error);
    }
  });
});

byId("delete-group").addEventListener("click", () => runAction(async () => {
  const group = groups.find((item) => item.id === selectedGroupId);
  if (!group || !window.confirm(`Excluir o grupo “${group.name}” e suas ${group.accounts.length} contas?`)) return;
  await window.idleFrancis.deleteGroup(group.id);
  selectedGroupId = null;
  await refresh();
}));

void refresh().catch(showError);
setInterval(() => { void refresh().catch(() => {}); }, 3000);
