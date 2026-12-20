const byId = (id) => document.getElementById(id);
let latestHostControl = null;
let reloadPending = false;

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

function renderReloadState(control) {
  const button = byId("reload-all-accounts");
  if (reloadPending && control?.error) {
    reloadPending = false;
    byId("reload-note").textContent = "A troca não terminou: " + control.error;
  } else if (reloadPending && control?.phase === "active" && control.activeHost === "ubuntu") {
    reloadPending = false;
    byId("reload-note").textContent = "Ubuntu ativo; as contas foram reabertas. Confira se alguma página pede login.";
  }
  button.disabled = reloadPending || !control?.connected || control.phase !== "active" || !control.activeHost;
  button.textContent = reloadPending ? "Aguardando troca…" : "Recarregar contas";
}

async function refresh() {
  try {
    const response = await fetch("/api/status", { cache: "no-store", credentials: "same-origin" });
    if (!response.ok) throw new Error(response.status === 403 ? "Acesse com a conta autorizada na sua rede Tailscale." : "O Ubuntu não respondeu. Tente novamente.");
    const { hostControl } = await response.json();
    latestHostControl = hostControl;
    byId("connection").textContent = "Ubuntu conectado";
    byId("error").textContent = "";
    renderHostControl(hostControl);
    renderReloadState(hostControl);
  } catch (error) {
    byId("connection").textContent = "Sem conexão";
    byId("error").textContent = error.message;
  }
}

byId("reload-all-accounts").addEventListener("click", async () => {
  if (!latestHostControl?.connected || latestHostControl.phase !== "active") return;
  const button = byId("reload-all-accounts");
  try {
    const currentResponse = await fetch("/api/status", { cache: "no-store", credentials: "same-origin" });
    if (!currentResponse.ok) throw new Error("Não foi possível confirmar o computador ativo.");
    const current = await currentResponse.json();
    const control = current.hostControl;
    latestHostControl = control;
    if (!control?.connected || control.phase !== "active") {
      renderReloadState(control);
      return;
    }
    const message = control.activeHost === "ubuntu"
      ? "Recarregar todas as contas do Ubuntu? As páginas abertas serão atualizadas e as paradas serão abertas. Isso pode interromper ações ainda não salvas. O login feito nesta visualização remota usa o perfil do Ubuntu; um login em outra aba do celular não é transferido."
      : "Trocar o computador ativo para Ubuntu? As sessões abertas no Windows serão fechadas; o Ubuntu abrirá todas as contas. Isso pode interromper ações ainda não salvas. O login feito nesta visualização remota usa o perfil do Ubuntu; um login em outra aba do celular não é transferido.";
    if (!window.confirm(message)) return;
    button.disabled = true;
    button.textContent = "Recarregando…";
    byId("reload-note").textContent = "Solicitando a troca segura para Ubuntu…";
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
