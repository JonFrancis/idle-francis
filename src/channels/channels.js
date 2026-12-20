const api = window.idleChannels;
const $ = (id) => document.getElementById(id);
let summary;
let platform = "twitch";
let account = 1;
let busy = false;
const namespace = () => account === 1 ? platform : `${platform}${account}`;
const state = () => summary?.states?.[namespace()];
const option = (label, value, selected) => `<option value="${escapeHtml(value)}"${selected ? " selected" : ""}>${escapeHtml(label)}</option>`;

function showError(error) { $("error").textContent = error?.message || String(error); $("error").hidden = false; }
async function run(action) {
  if (busy) return;
  busy = true;
  $("error").hidden = true;
  try { await action(); await refresh(); } catch (error) { showError(error); }
  finally { busy = false; }
}
async function invoke(action, ...args) { return api.invoke(namespace(), action, ...args); }
async function refresh() { summary = await api.summary(); render(); }

function formatMemoryMiB(value) {
  if (!Number.isFinite(value)) return "—";
  if (value < 1024) return `${Math.round(value)} MiB`;
  return `${(value / 1024).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} GiB`;
}

function accountMemory(platform, accountNumber) {
  const name = accountNumber === 1 ? platform : `${platform}${accountNumber}`;
  return summary.states?.[name]?.memoryMiB;
}

function platformMemory(platform) {
  const values = Array.from({ length: summary.config.accounts[platform] }, (_, index) => accountMemory(platform, index + 1));
  return values.every((value) => Number.isFinite(value)) ? values.reduce((total, value) => total + value, 0) : null;
}

function render() {
  $("platforms").replaceChildren();
  for (const name of ["twitch", "kick"]) {
    const button = document.createElement("button");
    button.textContent = `${name === "twitch" ? "Twitch" : "Kick"} · ${formatMemoryMiB(platformMemory(name))}`;
    button.title = `RAM residente dos processos das contas ${name === "twitch" ? "Twitch" : "Kick"}; inclui as janelas de API, lives e loja.`;
    button.classList.toggle("active", platform === name);
    button.onclick = () => { platform = name; account = 1; render(); };
    $("platforms").append(button);
  }
  const config = summary.config;
  $("platform-settings").innerHTML = `<div class="row"><label><input id="platform-enabled" type="checkbox" ${config.enabled[platform] ? "checked" : ""}> Acompanhar ${platform === "twitch" ? "Twitch" : "Kick"}</label><label>Contas <select id="account-count">${[1,2,3,4].map((n) => option(String(n), n, n === config.accounts[platform])).join("")}</select></label><span class="muted">Cada conta mantém login, canais e preferências próprios neste computador.</span></div>`;
  $("platform-enabled").onchange = (event) => run(() => api.configure(platform, { enabled: event.target.checked }));
  $("account-count").onchange = (event) => run(() => api.configure(platform, { accounts: Number(event.target.value) }));
  $("accounts").replaceChildren();
  for (let n = 1; n <= config.accounts[platform]; n++) {
    const button = document.createElement("button"); button.textContent = `Conta ${n} · ${formatMemoryMiB(accountMemory(platform, n))}`;
    button.title = "RAM residente dos renderizadores pertencentes a esta conta, incluindo lives e janelas de apoio.";
    button.classList.toggle("active", n === account);
    button.onclick = () => { account = n; render(); };
    $("accounts").append(button);
  }
  if (account > config.accounts[platform]) account = config.accounts[platform];
  const s = state();
  if (!s) { $("account").textContent = "Preparando conta…"; $("channel-list").replaceChildren(); return; }
  const loginInstructions = s.browserLogin
    ? `<div class="device-login" role="status"><strong>${s.browserLogin.checking ? "Verificando login da Twitch" : "Login da Twitch aberto no Chrome"}</strong><p>${s.browserLogin.checking ? "O app está confirmando a conta e atualizando os canais." : "Conclua o login na janela oficial da Twitch que abriu no painel do Ubuntu."}</p>${s.browserLogin.checking ? "" : "<button id=\"login-cancel\">Cancelar login</button>"}</div>`
    : s.deviceLogin
      ? `<div class="device-login" role="status"><strong>Concluir login da Twitch</strong><p>No navegador, acesse <span class="activation-url">${escapeHtml(s.deviceLogin.verificationUrl)}</span> e digite este código:</p><code class="device-login-code">${escapeHtml(s.deviceLogin.userCode)}</code><button id="login-cancel">Cancelar login</button></div>`
    : s.loginStarting
      ? `<div class="device-login" role="status"><span>Abrindo o Chrome para a Twitch…</span><button id="login-cancel">Cancelar login</button></div>`
      : "";
  const targetOptions = [option("Melhor bônus disponível", "", !s.bonusTarget), ...(s.bonusOptions || []).map((item) => {
    const value = typeof item === "string" ? item : item.value || item.key || "";
    const label = typeof item === "string" ? item : item.label || item.name || `${item.kind} · ${item.hours} h · ${item.cost} pts`;
    return option(label, value, s.bonusTarget === value);
  })].join("");
  $("account").innerHTML = `<h2>${s.loggedIn ? `Conectado como ${escapeHtml(s.username || "conta")}` : "Login pendente"}</h2>
    ${s.loginError ? `<p class="login-error" role="alert">${escapeHtml(s.loginError)}</p>` : ""}
    <div class="row"><button id="login" ${s.loginStarting || s.deviceLogin || s.browserLogin ? "disabled" : ""}>Entrar</button><button id="logout">Sair da conta</button><button id="refresh">Atualizar</button><span class="muted" title="RAM residente dos processos desta conta; inclui espectadores ocultos, a janela API e janelas temporárias de apoio.">${s.channels.filter((c) => c.watching).length} lives acompanhadas · RAM ${formatMemoryMiB(s.memoryMiB)}</span></div>
    ${loginInstructions}
    <div class="row"><label><input data-setting="farming:set" type="checkbox" ${s.farming ? "checked" : ""}> Acompanhar automaticamente</label><label><input data-setting="rotation:set" type="checkbox" ${s.rotation ? "checked" : ""}> Rodízio</label><label><input data-setting="lowQuality:set" type="checkbox" ${s.lowQuality ? "checked" : ""}> Qualidade baixa</label><label>Lives simultâneas <input id="max-watchers" type="number" min="1" max="30" value="${s.maxWatchers}"></label></div>
    <div class="row"><label>Alvo do rodízio <select id="bonus-target">${targetOptions}</select></label><label><input id="auto-bonus" type="checkbox" ${s.autoBonus?.on ? "checked" : ""}> Resgate automático de bônus</label>${platform === "twitch" ? `<label><input data-setting="autoChest:set" type="checkbox" ${s.autoChest ? "checked" : ""}> Coletar baú automaticamente</label>` : ""}</div>
    <div class="row"><label><input id="auto-redeem" type="checkbox" ${s.redeem?.auto?.on ? "checked" : ""}> Resgatar alvo automaticamente</label><button id="redeem-now">Resgatar alvo agora</button><button id="limit-test">${s.limitTest ? "Parar teste de limite" : "Medir limite de lives"}</button><span class="muted">${s.limitResult ? escapeHtml(JSON.stringify(s.limitResult)) : ""}</span></div>
    <div id="auto-bonus-list"></div>`;
  $("login").onclick = () => run(() => invoke("login:show"));
  if ($("login-cancel")) $("login-cancel").onclick = () => run(() => invoke("login:cancel"));
  $("logout").onclick = () => run(() => invoke("logout"));
  $("refresh").onclick = () => run(() => invoke("refresh"));
  for (const input of $("account").querySelectorAll("[data-setting]")) input.onchange = (event) => run(() => invoke(input.dataset.setting, event.target.checked));
  $("max-watchers").onchange = (event) => run(() => invoke("maxWatchers:set", Number(event.target.value)));
  $("bonus-target").onchange = (event) => run(() => invoke("bonusTarget:set", event.target.value));
  $("auto-bonus").onchange = (event) => run(() => invoke("autoBonus:set", { on: event.target.checked }));
  $("auto-redeem").onchange = (event) => run(() => invoke("autoRedeem:set", { on: event.target.checked, target: s.bonusTarget || s.bonusOptions?.[0]?.value || "" }));
  $("redeem-now").onclick = () => run(() => invoke("redeem:run", $("bonus-target").value || s.bonusOptions?.[0]?.value || ""));
  $("limit-test").onclick = () => run(() => invoke(s.limitTest ? "limitTest:stop" : "limitTest:start"));
  renderAutoBonuses(s);
  renderChannels(s);
}

function escapeHtml(value) { return String(value).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]); }
function renderAutoBonuses(s) {
  const list = $("auto-bonus-list");
  for (const bonus of s.autoBonus?.bonus || []) {
    const row = document.createElement("div"); row.className = "row";
    const enabled = document.createElement("input"); enabled.type = "checkbox"; enabled.checked = bonus.ligado;
    enabled.onchange = () => run(() => invoke("autoBonus:set", { ligar: { kind: bonus.kind, on: enabled.checked } }));
    const label = document.createElement("label"); label.append(enabled, document.createTextNode(bonus.nome));
    const hours = document.createElement("select");
    for (const value of [1, 3, 5, 10]) {
      const item = document.createElement("option"); item.value = String(value); item.textContent = `${value} h`; item.selected = bonus.horas === value; hours.append(item);
    }
    hours.onchange = () => run(() => invoke("autoBonus:set", { horas: { kind: bonus.kind, h: Number(hours.value) } }));
    const up = document.createElement("button"); up.textContent = "Subir prioridade";
    up.onclick = () => run(() => invoke("autoBonus:set", { subir: bonus.kind }));
    const note = document.createElement("span"); note.className = "muted"; note.textContent = `${bonus.preco ?? "?"} pts · ${bonus.motivo || ""}`;
    row.append(label, hours, up, note); list.append(row);
  }
}
function renderChannels(s) {
  const list = $("channel-list"); list.replaceChildren();
  for (const c of s.channels) {
    const row = document.createElement("div"); row.className = "channel";
    const info = document.createElement("div");
    const title = document.createElement("strong"); title.textContent = `${c.displayName}${c.subscribed ? " ★" : ""}`;
    const detail = document.createElement("small");
    detail.textContent = `${c.live ? "Ao vivo" : "Offline"} · ${c.watching ? "Assistindo" : "Na fila"} · ${c.points == null ? "Pontos indisponíveis" : `${c.points} pontos`} · ${c.gained ? `+${c.gained} ganhos` : "sem ganho observado"}${c.error ? ` · ${c.error}` : ""}`;
    info.append(title, detail);
    const actions = document.createElement("div"); actions.className = "row";
    for (const [label, action] of [["Abrir", "channel:show"], ["Loja", "store:open"], [s.favorites.includes(c.slug) ? "★" : "☆", "favorite:toggle"], ["Remover", "channels:remove"]]) {
      const button = document.createElement("button"); button.textContent = label;
      button.onclick = () => run(() => invoke(action, c.slug)); actions.append(button);
    }
    row.append(info, actions); list.append(row);
  }
}
$("add-channel").onsubmit = (event) => { event.preventDefault(); const input = $("new-channel"); const slug = input.value.trim().toLowerCase(); run(async () => { await invoke("channels:add", slug); input.value = ""; }); };
refresh().catch(showError);
setInterval(() => { if (!busy) refresh().catch(showError); }, 5000);
