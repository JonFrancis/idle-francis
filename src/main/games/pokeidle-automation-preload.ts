import { contextBridge, ipcRenderer } from "electron";

const groupIdArgument = process.argv.find((argument) => argument.startsWith("--idle-francis-group-id="));
const accountIdArgument = process.argv.find((argument) => argument.startsWith("--idle-francis-account-id="));
const groupId = groupIdArgument?.slice("--idle-francis-group-id=".length);
const accountId = accountIdArgument?.slice("--idle-francis-account-id=".length);
const isId = (value: string | undefined): value is string =>
  Boolean(value && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value));

if (isId(groupId) && isId(accountId)) {
  contextBridge.exposeInMainWorld("idleFrancisPokeIdleAutomation", Object.freeze({
    setEnabled: (enabled: unknown) => {
      if (typeof enabled !== "boolean") return Promise.reject(new TypeError("Automation state must be boolean"));
      return ipcRenderer.invoke("account:set-auto-xp-hunt", groupId, accountId, enabled);
    },
    reportSummary: (summary: unknown) => {
      if (!summary || typeof summary !== "object" || Array.isArray(summary)) return;
      ipcRenderer.send("pokeidle:summary", accountId, summary);
    },
  }));
}
