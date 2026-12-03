import { contextBridge, ipcRenderer } from "electron";

contextBridge.exposeInMainWorld("idleFrancis", {
  getRuntimeSnapshot: () => ipcRenderer.invoke("runtime:snapshot"),
});
