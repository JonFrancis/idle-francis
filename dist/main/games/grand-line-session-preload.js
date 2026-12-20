"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const electron_1 = require("electron");
const channel = "grand-line:read-session-token";
const accountArgument = process.argv.find((argument) => argument.startsWith("--idle-francis-account-id="));
const accountId = accountArgument?.slice("--idle-francis-account-id=".length);
if (accountId && /^[A-Za-z0-9_-]{1,128}$/.test(accountId)) {
    try {
        const currentUrl = new URL(window.location.href);
        if (currentUrl.hostname.toLowerCase() === "grandline.idleverse.online") {
            electron_1.contextBridge.exposeInMainWorld("idleFrancisGrandLineSummary", Object.freeze({
                reportSummary: (summary) => {
                    if (!summary || typeof summary !== "object" || Array.isArray(summary))
                        return;
                    electron_1.ipcRenderer.send("grandline:summary", accountId, summary);
                },
            }));
            const token = electron_1.ipcRenderer.sendSync(channel, accountId);
            if (typeof token === "string" && token.length > 0 && token.length <= 16_384) {
                window.sessionStorage.setItem("gla.token", token);
            }
        }
    }
    catch {
        // Leave the game's regular manual login flow available if secure restore is unavailable.
    }
}
//# sourceMappingURL=grand-line-session-preload.js.map