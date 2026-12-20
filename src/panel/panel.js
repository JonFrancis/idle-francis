const byId = (id) => document.getElementById(id);
const statusLabels = { running: "Página aberta", starting: "Abrindo…", stopping: "Encerrando…", stopped: "Parada", failed: "Falha ao abrir" };
const knownStatuses = new Set(Object.keys(statusLabels));
let lastSnapshot = "";

function hostLabel(host) { return host === "windows" ? "Windows" : "Ubuntu"; }

function renderHostControl(control) {
  const summary = byId("host-control-summary");
  const note = byId("host-control-note");
  if (!control?.connected || !control.activeHost) {
    summary.textContent = "Sem conexão com o estado compartilhado.";
    note.textContent = control?.error || "Nenhum computador pode iniciar contas sem confirmar o estado.";
  } else if (control.phase === "stopping" && control.transition) {
    summary.textContent = `Parando as sessões no ${hostLabel(control.transition.fromHost)}…`;
    note.textContent = control.hosts[control.transition.fromHost]
      ? "O destino só abrirá contas após a confirmação de parada."
      : `Aguardando o ${hostLabel(control.transition.fromHost)} confirmar a parada; não haverá tomada de controle automática.`;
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

function createSessionRow(groupName, accountName, status) {
  const row = document.createElement("article");
  row.className = "session-row";

  const identity = document.createElement("div");
  identity.className = "session-identity";
  const account = document.createElement("span");
  account.className = "account-name";
  account.textContent = accountName;
  const group = document.createElement("span");
  group.className = "group-name";
  group.textContent = groupName;
  identity.append(account, group);

  const safeStatus = knownStatuses.has(status) ? status : "stopped";
  const badge = document.createElement("span");
  badge.className = `status status-${safeStatus}`;
  badge.textContent = statusLabels[safeStatus];
  row.append(identity, badge);
  return row;
}

function fillSection(sectionId, listId, accounts) {
  const section = byId(sectionId);
  const list = byId(listId);
  list.replaceChildren();
  for (const account of accounts) {
    list.append(createSessionRow(account.groupName, account.accountName, account.status));
  }
  section.hidden = accounts.length === 0;
}

async function refresh() {
  try {
    const response = await fetch("/api/status", { cache: "no-store", credentials: "same-origin" });
    if (!response.ok) throw new Error(response.status === 403 ? "Acesse com a conta autorizada na sua rede Tailscale." : "O Ubuntu não respondeu. Tente novamente.");
    const { runtime, hostControl } = await response.json();
    byId("connection").textContent = "Ubuntu conectado";
    byId("error").textContent = "";
    byId("updated").textContent = `Atualizado às ${new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })} · atualização a cada 5 segundos.`;
    renderHostControl(hostControl ?? runtime.hostControl);
    const state = JSON.stringify([runtime, hostControl]);
    if (state === lastSnapshot) return;
    lastSnapshot = state;
    const groups = runtime.groups;
    const sessions = new Map(runtime.sessions.map(session => [session.id, session]));
    const accounts = groups.flatMap(group => group.accounts.map(account => ({
      groupName: group.name,
      accountName: account.name,
      status: sessions.get(account.id)?.status || "stopped",
    })));
    const attention = accounts.filter(account => account.status === "failed" || account.status === "stopped");
    const transitions = accounts.filter(account => account.status === "starting" || account.status === "stopping");
    const running = accounts.filter(account => account.status === "running");

    byId("summary").textContent = `${running.length} de ${accounts.length} páginas abertas.`;
    byId("empty-state").hidden = groups.length !== 0;
    byId("attention-count").textContent = String(attention.length);
    byId("attention-summary").textContent = attention.length === 0
      ? "Nenhuma sessão parada ou com falha."
      : `${attention.length} ${attention.length === 1 ? "sessão parada ou com falha" : "sessões paradas ou com falha"}.`;
    byId("running-count").textContent = String(running.length);

    fillSection("attention-section", "attention-list", attention);
    byId("attention-section").hidden = groups.length === 0;
    fillSection("transition-section", "transition-list", transitions);
    fillSection("running-section", "running-list", running);
    if (groups.length === 0) byId("summary").textContent = "Nenhuma conta cadastrada no Ubuntu.";
  } catch (error) {
    byId("connection").textContent = "Sem conexão";
    byId("error").textContent = error.message;
    byId("updated").textContent = "Não foi possível atualizar; os dados podem estar desatualizados.";
  }
}

for (const button of document.querySelectorAll("[data-host-target]")) {
  button.addEventListener("click", async () => {
    const target = button.dataset.hostTarget;
    if (target !== "windows" && target !== "ubuntu") return;
    try {
      const response = await fetch("/api/status", { cache: "no-store", credentials: "same-origin" });
      if (!response.ok) throw new Error("Não foi possível confirmar o computador ativo.");
      const { hostControl } = await response.json();
      if (!hostControl?.connected || !hostControl.activeHost || target === hostControl.activeHost) return;
      if (!window.confirm(`Trocar as sessões de ${hostLabel(hostControl.activeHost)} para ${hostLabel(target)}? O host atual fechará as páginas antes de o destino abrir as contas. Se o destino estiver offline, as sessões aguardarão.`)) return;
      const result = await fetch("/api/host-control/switch", {
        method: "POST",
        cache: "no-store",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ target }),
      });
      const payload = await result.json();
      if (!result.ok) throw new Error(payload.error || "Não foi possível iniciar a troca.");
      renderHostControl(payload);
      byId("error").textContent = "";
      void refresh();
    } catch (error) {
      byId("error").textContent = error instanceof Error ? error.message : String(error);
    }
  });
}

byId("connect").addEventListener("click", () => {
  byId("desktop").src = "/desktop/vnc.html?autoconnect=1&resize=scale&shared=1&path=/desktop/websockify";
  byId("viewer").hidden = false;
  byId("connect").hidden = true;
});
byId("disconnect").addEventListener("click", () => {
  byId("desktop").removeAttribute("src");
  byId("viewer").hidden = true;
  byId("connect").hidden = false;
});
void refresh();
setInterval(() => { void refresh(); }, 5000);
