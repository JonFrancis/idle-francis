export function buildUbuntuUserService(executablePath: string, appPath: string, isPackaged: boolean): string {
  const command = [executablePath, ...(!isPackaged ? [appPath] : [])].map(quoteSystemdArgument).join(" ");
  return `[Unit]
Description=Idle Francis game sessions
After=network-online.target

[Service]
Type=simple
Environment=IDLE_FRANCIS_BACKGROUND=1
ExecStart=/usr/bin/xvfb-run -a ${command}
Restart=on-failure
RestartSec=10

[Install]
WantedBy=default.target
`;
}

function quoteSystemdArgument(value: string): string {
  return `"${value.replace(/%/g, "%%").replace(/[\\"]/g, "\\$&")}"`;
}
