"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildUbuntuUserService = buildUbuntuUserService;
function buildUbuntuUserService(executablePath, appPath, isPackaged, launcherPath, environmentPath) {
    if (environmentPath && (!environmentPath.startsWith("/") || /[\r\n\0]/.test(environmentPath))) {
        throw new Error("The service environment file must be an absolute path");
    }
    const command = [executablePath, ...(!isPackaged ? [appPath] : [])].map(quoteSystemdArgument).join(" ");
    return `[Unit]
Description=Idle Francis game sessions
After=network-online.target

[Service]
Type=simple
Environment=IDLE_FRANCIS_BACKGROUND=1
${environmentPath ? `EnvironmentFile=${environmentPath.replace(/%/g, "%%")}\n` : ""}${launcherPath ? `ExecStart=${quoteSystemdArgument(launcherPath)}` : `ExecStart=/usr/bin/xvfb-run -a ${command}`}
Restart=${launcherPath ? "always" : "on-failure"}
RestartSec=10

[Install]
WantedBy=default.target
`;
}
function quoteSystemdArgument(value) {
    return `"${value.replace(/%/g, "%%").replace(/[\\"]/g, "\\$&")}"`;
}
//# sourceMappingURL=startup-manager.js.map