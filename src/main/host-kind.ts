import type { HostKind } from "./runtime/runtime-coordinator.js";

export function identifyHost(platform: NodeJS.Platform = process.platform): HostKind {
  if (platform === "win32") {
    return "windows";
  }

  if (platform === "linux") {
    return "ubuntu";
  }

  throw new Error(`Unsupported platform: ${platform}`);
}

export function hostLabel(host: HostKind): string {
  return host === "windows" ? "Windows" : "Ubuntu / Linux";
}
