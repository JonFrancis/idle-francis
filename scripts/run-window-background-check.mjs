import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const electronPath = require("electron");
const profile = await mkdtemp(join(tmpdir(), "idle-francis-window-background-"));
const child = spawn(electronPath, [join(projectRoot, "scripts", "check-window-background.cjs")], {
  cwd: projectRoot,
  env: { ...process.env, IDLE_FRANCIS_TEST_PROFILE: profile },
  stdio: "inherit",
});

let exitCode = 1;
try {
  exitCode = await new Promise((resolve, reject) => {
    child.once("error", reject);
    child.once("exit", (code, signal) => resolve(code ?? (signal ? 1 : 0)));
  });
} finally {
  await rm(profile, { recursive: true, force: true });
}

process.exitCode = exitCode;
