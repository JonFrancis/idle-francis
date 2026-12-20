const byId = (id) => document.getElementById(id);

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

async function refresh() {
  try {
    const response = await fetch("/api/status", { cache: "no-store", credentials: "same-origin" });
    if (!response.ok) throw new Error(response.status === 403 ? "Acesse com a conta autorizada na sua rede Tailscale." : "O Ubuntu não respondeu. Tente novamente.");
    const { hostControl } = await response.json();
    byId("connection").textContent = "Ubuntu conectado";
    byId("error").textContent = "";
    renderHostControl(hostControl);
  } catch (error) {
    byId("connection").textContent = "Sem conexão";
    byId("error").textContent = error.message;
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

void refresh();
setInterval(() => { void refresh(); }, 5000);
