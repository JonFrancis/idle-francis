"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.identifyHost = identifyHost;
exports.hostLabel = hostLabel;
function identifyHost(platform = process.platform) {
    if (platform === "win32") {
        return "windows";
    }
    if (platform === "linux") {
        return "ubuntu";
    }
    throw new Error(`Unsupported platform: ${platform}`);
}
function hostLabel(host) {
    return host === "windows" ? "Windows" : "Ubuntu / Linux";
}
//# sourceMappingURL=host-kind.js.map