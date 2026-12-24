import { packager } from "@electron/packager";
import { spawnSync } from "node:child_process";
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const manifest = JSON.parse(await readFile(join(projectRoot, "package.json"), "utf8"));
const stagingPath = await mkdtemp(join(tmpdir(), "idle-francis-package-"));
const previewName = process.argv.find((argument) => argument.startsWith("--preview="))?.slice("--preview=".length)
  ?? (process.argv.includes("--preview") ? "compact-preview" : "");
if (previewName && !/^[a-z0-9-]+$/.test(previewName)) throw new Error("Invalid preview folder name");
const outputPath = join(projectRoot, "release", previewName);

try {
  await cp(join(projectRoot, "dist"), join(stagingPath, "dist"), { recursive: true });
  await mkdir(join(stagingPath, "src"), { recursive: true });
  await cp(join(projectRoot, "src", "renderer"), join(stagingPath, "src", "renderer"), { recursive: true });
  await cp(join(projectRoot, "src", "assets"), join(stagingPath, "src", "assets"), { recursive: true });
  await cp(join(projectRoot, "src", "panel"), join(stagingPath, "src", "panel"), { recursive: true });
  await cp(join(projectRoot, "package.json"), join(stagingPath, "package.json"));
  await cp(join(projectRoot, "package-lock.json"), join(stagingPath, "package-lock.json"));
  const npm = process.platform === "win32" ? "npm.cmd" : "npm";
  const install = spawnSync(npm, ["ci", "--omit=dev", "--ignore-scripts", "--no-audit", "--no-fund"], {
    cwd: stagingPath,
    stdio: "inherit",
    shell: process.platform === "win32",
  });
  if (install.error) throw install.error;
  if (install.status !== 0) throw new Error(`Production dependency install failed with status ${install.status}`);
  await rm(join(stagingPath, "package-lock.json"), { force: true });
  await writeFile(join(stagingPath, "package.json"), JSON.stringify({
    name: manifest.name,
    productName: manifest.productName,
    version: manifest.version,
    description: manifest.description,
    main: manifest.main,
    private: true,
    dependencies: manifest.dependencies ?? {},
  }, null, 2));

  const paths = await packager({
    dir: stagingPath,
    out: outputPath,
    name: "Idle Francis",
    executableName: "IdleFrancis",
    platform: "win32",
    arch: "x64",
    electronVersion: manifest.devDependencies.electron,
    asar: true,
    asarUnpack: ["node_modules/@electron-internal/extract-zip/**/*.node"],
    overwrite: true,
    prune: false,
  });
  for (const path of paths) {
    await writeFile(join(path, "LEIA-ME.txt"), [
      "Idle Francis — versão de teste para Windows",
      "Abra IdleFrancis.exe e mantenha esta pasta completa.",
      "Seus jogos e logins são salvos no perfil local do Windows, fora desta pasta.",
      "Fechar a janela oculta o app na bandeja e mantém as sessões. Use Sair no menu da bandeja para encerrar.",
      "Alternar entre grupos mantém as outras contas abertas em modo econômico.",
      "Antes de entrar, encerre a mesma conta em outros aplicativos e respeite os limites do jogo.",
      "Esta prévia ainda precisa da validação visual da bandeja e do uso com contas reais. O painel Ubuntu já foi implantado.",
      "",
    ].join("\r\n"));
    process.stdout.write(`Pacote criado: ${path}\n`);
  }
} finally {
  const stagingRelativePath = relative(tmpdir(), stagingPath);
  if (isAbsolute(stagingRelativePath) || stagingRelativePath.startsWith("..") || !stagingRelativePath.startsWith("idle-francis-package-")) {
    throw new Error("Refusing to remove a staging directory outside the temporary package location");
  }
  await rm(stagingPath, { recursive: true, force: true });
}
