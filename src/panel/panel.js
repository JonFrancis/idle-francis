const byId = (id) => document.getElementById(id);
const statusLabels = { running: "Página aberta", starting: "Abrindo…", stopping: "Encerrando…", stopped: "Parada", failed: "Falha ao abrir" };
const knownStatuses = new Set(Object.keys(statusLabels));
let lastSnapshot = "";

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
    const { runtime } = await response.json();
    byId("connection").textContent = "Ubuntu conectado";
    byId("error").textContent = "";
    byId("updated").textContent = `Atualizado às ${new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })} · atualização a cada 5 segundos.`;
    const state = JSON.stringify(runtime);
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
