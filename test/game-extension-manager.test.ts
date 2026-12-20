import assert from "node:assert/strict";
import { deflateRawSync } from "node:zlib";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { GameExtensionManager } from "../src/main/games/game-extension-manager.js";

test("imports a DEFLATE-compressed extension ZIP", async () => {
  const directory = await mkdtemp(join(tmpdir(), "idle-francis-extension-"));

  try {
    const zipPath = join(directory, "extension.zip");
    const manifest = JSON.stringify({ manifest_version: 3, name: "ZIP test", version: "1.0.0" });
    await writeFile(zipPath, createZip({
      "manifest.json": manifest,
      "content.js": "window.extensionZipTest = true;\n".repeat(128),
    }));

    const manager = new GameExtensionManager(join(directory, "extensions"));
    const extension = await manager.importLocalExtension(zipPath, "file");

    assert.equal(extension.name, "ZIP test");
    assert.equal(extension.version, "1.0.0");
    assert.equal(extension.source, "local");
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

function createZip(entries: Record<string, string>): Buffer {
  const localEntries: Buffer[] = [];
  const centralEntries: Buffer[] = [];
  let localOffset = 0;

  for (const [name, value] of Object.entries(entries)) {
    const nameBytes = Buffer.from(name, "utf8");
    const source = Buffer.from(value, "utf8");
    const compressed = deflateRawSync(source);
    const checksum = crc32(source);
    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(8, 8);
    localHeader.writeUInt32LE(checksum, 14);
    localHeader.writeUInt32LE(compressed.length, 18);
    localHeader.writeUInt32LE(source.length, 22);
    localHeader.writeUInt16LE(nameBytes.length, 26);
    localEntries.push(localHeader, nameBytes, compressed);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(8, 10);
    centralHeader.writeUInt32LE(checksum, 16);
    centralHeader.writeUInt32LE(compressed.length, 20);
    centralHeader.writeUInt32LE(source.length, 24);
    centralHeader.writeUInt16LE(nameBytes.length, 28);
    centralHeader.writeUInt32LE(localOffset, 42);
    centralEntries.push(centralHeader, nameBytes);
    localOffset += localHeader.length + nameBytes.length + compressed.length;
  }

  const centralDirectory = Buffer.concat(centralEntries);
  const endRecord = Buffer.alloc(22);
  endRecord.writeUInt32LE(0x06054b50, 0);
  endRecord.writeUInt16LE(Object.keys(entries).length, 8);
  endRecord.writeUInt16LE(Object.keys(entries).length, 10);
  endRecord.writeUInt32LE(centralDirectory.length, 12);
  endRecord.writeUInt32LE(localOffset, 16);
  return Buffer.concat([...localEntries, centralDirectory, endRecord]);
}

function crc32(value: Buffer): number {
  let checksum = 0xffffffff;
  for (const byte of value) {
    checksum ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      checksum = (checksum >>> 1) ^ ((checksum & 1) === 1 ? 0xedb88320 : 0);
    }
  }
  return (checksum ^ 0xffffffff) >>> 0;
}
