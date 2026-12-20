import { contextBridge, ipcRenderer } from "electron";

const accountArgument = process.argv.find((argument) => argument.startsWith("--idle-francis-account-id="));
const accountId = accountArgument?.slice("--idle-francis-account-id=".length);

if (accountId && /^[A-Za-z0-9_-]{1,128}$/.test(accountId)) {
  try {
    const currentUrl = new URL(window.location.href);
    const hostname = currentUrl.hostname.toLowerCase();
    if (hostname === "valoridle.com.br" || hostname.endsWith(".valoridle.com.br")) {
      contextBridge.exposeInMainWorld("idleFrancisValorIdleSummary", Object.freeze({
        reportSummary: (summary: unknown) => {
          if (!summary || typeof summary !== "object" || Array.isArray(summary)) return;
          ipcRenderer.send("valoridle:summary", accountId, summary);
        },
        reportStatus: (status: unknown) => {
          if (status !== null && status !== "login-required") return;
          ipcRenderer.send("valoridle:status", accountId, status);
        },
      }));
    }
  } catch {
    // Preserve the game's regular startup if the summary bridge cannot be exposed.
  }
}
