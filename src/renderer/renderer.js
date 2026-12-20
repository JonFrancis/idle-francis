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
    let modeLabel;
    if (group.integration?.id === "pokeidle") {
      modeLabel = document.createElement("label");
      modeLabel.className = "mode-label";
      modeLabel.title = "Modo econômico em segundo plano";
      const modeSelect = document.createElement("select");
      modeSelect.className = "mode-select";
      modeSelect.setAttribute("aria-label", `Modo econômico de ${account.name}`);
      for (const [value, label] of [["ultra", "Ultra"], ["economy", "Economia"], ["optimized", "Otimizado"], ["scene", "Cena"]]) {
        const option = document.createElement("option");
        option.value = value;
        option.textContent = label;
        modeSelect.append(option);
      }
      modeSelect.value = account.backgroundMode || "ultra";
      modeSelect.addEventListener("change", () => runAction(async () => {
        await window.idleFrancis.setAccountBackgroundMode(group.id, account.id, modeSelect.value);
        await refresh();
      }));
      modeLabel.append(modeSelect);
    }
    identity.append(icon, copy);

    const actions = document.createElement("div");
    actions.className = "account-actions";
    if (modeLabel) actions.append(modeLabel);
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
    card.append(identity, actions);
    list.append(card);
  }
}

function render() {
  requestAnimationFrame(updateGameViewLayout);
  const state = JSON.stringify([groups, sessions, selectedGroupId, selectedAccountId, globalEconomy, localHost, hostControlStatus]);
  if (state === lastRenderedState) return;
  lastRenderedState = state;
  const economyButton = byId("economy-toggle");
  economyButton.textContent = `Modo econômico global: ${globalEconomy ? "ligado" : "desligado"}`;
  economyButton.classList.toggle("enabled", globalEconomy);
  economyButton.setAttribute("aria-pressed", String(globalEconomy));
  economyButton.title = globalEconomy
    ? "Reduz o trabalho do navegador nas sessões sem foco. PokéIdle mantém o modo escolhido por conta e Grand Line seleciona Modo Light ao perder foco."
    : "Para o throttling e novas seleções automáticas. Modos que já foram selecionados dentro de um jogo permanecem até serem alterados lá.";
  byId("economy-help").textContent = globalEconomy
    ? "Ligado: menos trabalho do navegador sem foco; modo por conta no PokéIdle e Modo Light no Grand Line quando ele perde foco."
    : "Desligado: sem throttling nem novas seleções. Modos já aplicados no jogo permanecem.";
  renderGroups();
  const group = groups.find((item) => item.id === selectedGroupId);
  byId("group-actions").hidden = !group;
  welcome.hidden = groups.length > 0;
  gameView.hidden = !group;
  emptyGroups.hidden = groups.length === 0 || Boolean(group);
  if (!group) return;
  const integrationCount = group.integration
    ? groups.filter((item) => item.integration?.id === group.integration.id).reduce((sum, item) => sum + item.accounts.length, 0)
    : 0;
  byId("new-account").disabled = group.integration?.accountLimit !== undefined && integrationCount >= group.integration.accountLimit;
  byId("new-account").textContent = byId("new-account").disabled ? "Limite de contas" : "＋ Conta";
  renderAccounts(group);
}

async function refresh() {
  const refreshId = ++latestRefresh;
  const [runtime, library, preferences] = await Promise.all([
    window.idleFrancis.getRuntimeSnapshot(),
    window.idleFrancis.getLibrarySnapshot(),
    window.idleFrancis.getPreferences(),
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
  selectedAccountId = library.selectedAccountId;
  globalEconomy = library.globalEconomy;
  if (!groups.some((group) => group.id === selectedGroupId)) {
    selectedGroupId = groups[0]?.id ?? null;
  }
  if (selectedGroupId) selectedAccountId = await window.idleFrancis.selectGroup(selectedGroupId);
  else selectedAccountId = null;
  render();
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
