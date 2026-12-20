export function buildUbuntuUserService(executablePath: string, appPath: string, isPackaged: boolean, launcherPath?: string, environmentPath?: string): string {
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

function quoteSystemdArgument(value: string): string {
  return `"${value.replace(/%/g, "%%").replace(/[\\"]/g, "\\$&")}"`;
}
