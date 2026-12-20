import assert from "node:assert/strict";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import type { WebContents } from "electron";
import { GrandLineSessionVault, type SafeStorageApi } from "../src/main/games/grand-line-session-vault.js";

class TestSafeStorage implements SafeStorageApi {
  readonly #key = randomBytes(32);
  backend = "gnome_libsecret";
  available = true;

  getSelectedStorageBackend(): string { return this.backend; }
  async isAsyncEncryptionAvailable(): Promise<boolean> { return this.available; }

  async encryptStringAsync(plainText: string): Promise<Buffer> {
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", this.#key, iv);
    const encrypted = Buffer.concat([cipher.update(plainText, "utf8"), cipher.final()]);
    return Buffer.concat([iv, cipher.getAuthTag(), encrypted]);
  }

  async decryptStringAsync(encrypted: Buffer): Promise<{ shouldReEncrypt: boolean; result: string }> {
    const iv = encrypted.subarray(0, 12);
    const tag = encrypted.subarray(12, 28);
    const data = encrypted.subarray(28);
    const decipher = createDecipheriv("aes-256-gcm", this.#key, iv);
    decipher.setAuthTag(tag);
    return { shouldReEncrypt: false, result: Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8") };
  }
}

test("Grand Line tokens are encrypted, isolated by account, and returned only to the matching game view", async (t) => {
  const directory = await mkdtemp(join(tmpdir(), "idle-francis-grand-line-vault-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const storage = new TestSafeStorage();
  const vault = new GrandLineSessionVault(directory, storage, "linux");

  assert.equal(await vault.initialize(["account-a", "account-b"]), true);
  const tokenA = "fixture-session-token-a";
  const tokenB = "fixture-session-token-b";
  assert.equal(await vault.saveToken("account-a", tokenA), true);
  assert.equal(await vault.saveToken("account-b", tokenB), true);

  const encryptedFile = await readFile(join(directory, "account-a.enc"));
  assert.equal(encryptedFile.includes(Buffer.from(tokenA)), false);
  if (process.platform !== "win32") {
    assert.equal((await stat(join(directory, "account-a.enc"))).mode & 0o777, 0o600);
    assert.equal((await stat(directory)).mode & 0o777, 0o700);
  }

  const restored = new GrandLineSessionVault(directory, storage, "linux");
  assert.equal(await restored.initialize(["account-a", "account-b"]), true);
  let destroyed: (() => void) | undefined;
  const contents = {
    id: 71,
    once(_event: string, listener: () => void) { destroyed = listener; },
    isDestroyed: () => false,
    getURL: () => "https://grandline.idleverse.online/play/",
    executeJavaScript: async () => null,
  } as unknown as WebContents;
  restored.trackWebContents(contents, "account-a");

  assert.equal(restored.tokenForDocument(contents.id, "account-a", contents.getURL()), tokenA);
  assert.equal(restored.tokenForDocument(contents.id, "account-b", contents.getURL()), undefined);
  assert.equal(restored.tokenForDocument(contents.id + 1, "account-a", contents.getURL()), undefined);
  assert.equal(restored.tokenForDocument(contents.id, "account-a", "https://accounts.google.com/"), undefined);
  assert.equal(restored.tokenForDocument(contents.id, "account-a", "http://grandline.idleverse.online/play/"), undefined);

  const copiedFile = await readFile(join(directory, "account-a.enc"));
  await writeFile(join(directory, "account-b.enc"), copiedFile);
  const tampered = new GrandLineSessionVault(directory, storage, "linux");
  assert.equal(await tampered.initialize(["account-b"]), true);
  let secondDestroyed: (() => void) | undefined;
  const secondContents = { ...contents, id: 72, once(_event: string, listener: () => void) { secondDestroyed = listener; } } as unknown as WebContents;
  tampered.trackWebContents(secondContents, "account-b");
  assert.equal(tampered.tokenForDocument(secondContents.id, "account-b", secondContents.getURL()), undefined);

  destroyed?.();
  secondDestroyed?.();
});

test("Grand Line token storage refuses Linux basic_text and leaves no token file", async (t) => {
  const directory = await mkdtemp(join(tmpdir(), "idle-francis-grand-line-insecure-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const storage = new TestSafeStorage();
  storage.backend = "basic_text";
  const vault = new GrandLineSessionVault(directory, storage, "linux");

  assert.equal(await vault.initialize(["account-a"]), false);
  assert.equal(await vault.saveToken("account-a", "fixture-session-token"), false);
  await assert.rejects(readFile(join(directory, "account-a.enc")));
});

test("Grand Line secure storage refuses arbitrary account IDs", async (t) => {
  const directory = await mkdtemp(join(tmpdir(), "idle-francis-grand-line-invalid-id-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const storage = new TestSafeStorage();
  const vault = new GrandLineSessionVault(directory, storage, "linux");
  assert.equal(await vault.initialize(["../outside"]), true);
  assert.equal(await vault.saveToken("../outside", "fixture-session-token"), false);
});
