const byId = (id) => document.getElementById(id);
const statusLabels = { running: "Rodando", starting: "Abrindo…", stopping: "Encerrando…", stopped: "Parada", failed: "Falha" };
let lastSnapshot = "";

async function refresh() {
  try {
    const response = await fetch("/api/status", { cache: "no-store", credentials: "same-origin" });
    if (!response.ok) throw new Error(response.status === 403 ? "Acesse com a conta autorizada na sua rede Tailscale." : "O Ubuntu não respondeu. Tente novamente.");
    const { runtime } = await response.json();
    byId("connection").textContent = "Ubuntu conectado";
    byId("error").textContent = "";
    const state = JSON.stringify(runtime);
    if (state === lastSnapshot) return;
    lastSnapshot = state;
    const groups = runtime.groups;
    const sessions = new Map(runtime.sessions.map(session => [session.id, session]));
    const count = runtime.sessions.filter(session => session.status === "running").length;
    byId("summary").textContent = `${count} contas rodando · ${runtime.preferences.restoreGameSessions ? "restauração global ligada" : "restauração global desligada"}`;
    byId("groups").replaceChildren();
    if (!groups.length) {
      byId("summary").textContent = "Abra o aplicativo para cadastrar os jogos e entrar nas suas contas no Ubuntu.";
    }
    for (const group of groups) {
      const card = document.createElement("article");
      card.className = "group";
      const title = document.createElement("h3");
      title.textContent = group.name;
      const running = group.accounts.filter(account => sessions.get(account.id)?.status === "running").length;
      const countLabel = document.createElement("span");
      countLabel.className = "count";
      countLabel.textContent = `${running}/${group.accounts.length} rodando`;
      const accounts = document.createElement("div");
      accounts.className = "accounts";
      for (const account of group.accounts) {
        const row = document.createElement("div");
        row.className = "account";
        const name = document.createElement("span");
        name.textContent = account.name;
        const status = document.createElement("span");
        status.textContent = statusLabels[sessions.get(account.id)?.status] || "Parada";
        row.append(name, status);
        accounts.append(row);
      }
      card.append(title, countLabel, accounts);
      byId("groups").append(card);
    }
  } catch (error) {
    byId("connection").textContent = "Sem conexão";
    byId("error").textContent = error.message;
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
