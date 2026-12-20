import { contextBridge, ipcRenderer } from "electron";

const channel = "grand-line:read-session-token";
const accountArgument = process.argv.find((argument) => argument.startsWith("--idle-francis-account-id="));
const accountId = accountArgument?.slice("--idle-francis-account-id=".length);

if (accountId && /^[A-Za-z0-9_-]{1,128}$/.test(accountId)) {
  try {
    const currentUrl = new URL(window.location.href);
    if (currentUrl.hostname.toLowerCase() === "grandline.idleverse.online") {
      contextBridge.exposeInMainWorld("idleFrancisGrandLineSummary", Object.freeze({
        reportSummary: (summary: unknown) => {
          if (!summary || typeof summary !== "object" || Array.isArray(summary)) return;
          ipcRenderer.send("grandline:summary", accountId, summary);
        },
      }));
      const token: unknown = ipcRenderer.sendSync(channel, accountId);
      if (typeof token === "string" && token.length > 0 && token.length <= 16_384) {
        window.sessionStorage.setItem("gla.token", token);
      }
    }
  } catch {
    // Leave the game's regular manual login flow available if secure restore is unavailable.
  }
}
