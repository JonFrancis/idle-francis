const hostName = document.querySelector("#host-name");
const runtimeStatus = document.querySelector("#runtime-status");
const runtimeDetail = document.querySelector("#runtime-detail");
const emptyState = document.querySelector("#empty-state");
const sessionList = document.querySelector("#session-list");

function renderSessions(sessions) {
  sessionList.replaceChildren();

  for (const session of sessions) {
    const row = document.createElement("article");
    row.className = "session-row";

    const title = document.createElement("strong");
    title.textContent = session.label;

    const state = document.createElement("span");
    state.textContent = session.status;

    row.append(title, state);
    sessionList.append(row);
  }

  emptyState.hidden = sessions.length > 0;
  sessionList.hidden = sessions.length === 0;
}

async function loadRuntime() {
  try {
    const snapshot = await window.idleFrancis.getRuntimeSnapshot();
    hostName.textContent = snapshot.hostLabel;
    runtimeStatus.textContent = "Pronto";
    runtimeStatus.classList.add("ready");
    runtimeDetail.textContent = `${snapshot.sessions.length} sessões · armazenamento local ativo`;
    renderSessions(snapshot.sessions);
  } catch {
    runtimeStatus.textContent = "Indisponível";
    runtimeDetail.textContent = "Não foi possível consultar o runtime local";
  }
}

void loadRuntime();
