"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.GameExtensionManager = void 0;
const node_crypto_1 = require("node:crypto");
const node_child_process_1 = require("node:child_process");
const promises_1 = require("node:fs/promises");
const node_path_1 = require("node:path");
const node_util_1 = require("node:util");
const extension_catalog_js_1 = require("./extension-catalog.js");
const MAX_EXTENSION_BYTES = 24 * 1024 * 1024;
const MAX_EXTENSION_FILES = 1500;
const LOCAL_EXTENSION_ID = /^local-[0-9a-f-]{36}$/;
const execFileAsync = (0, node_util_1.promisify)(node_child_process_1.execFile);
const SUPPORTED_PERMISSIONS = new Set(["storage", "scripting", "tabs", "webRequest"]);
const SUPPORTED_PARTIAL_PERMISSIONS = new Set(["tabs"]);
class GameExtensionManager {
    rootPath;
    #pendingPackages = new Map();
    #packageErrors = new Map();
    #runtimeStatus = new Map();
    #loadedBySession = new WeakMap();
    constructor(rootPath) {
        this.rootPath = rootPath;
    }
    async preloadGroups(groups) {
        const ids = new Set(groups.flatMap((group) => group.extensionIds ?? []));
        await Promise.all([...ids].map(async (id) => {
            try {
                await this.#ensurePackage(id);
            }
            catch (error) {
                this.#packageErrors.set(id, errorMessage(error));
            }
        }));
    }
    async snapshot() {
        const extensions = [];
        for (const extension of extension_catalog_js_1.POKEIDLE_EXTENSIONS) {
            extensions.push(await this.#descriptorForStoreExtension(extension));
        }
        const localRoot = (0, node_path_1.join)(this.rootPath, "local");
        const localIds = await (0, promises_1.readdir)(localRoot, { withFileTypes: true }).catch((error) => {
            if (isMissingFile(error))
                return [];
            throw error;
        });
        for (const entry of localIds) {
            if (!entry.isDirectory() || !LOCAL_EXTENSION_ID.test(entry.name))
                continue;
            try {
                const packageDetails = await this.#readPackage((0, node_path_1.join)(localRoot, entry.name), entry.name);
                extensions.push(packageDetails.descriptor);
            }
            catch (error) {
                extensions.push({
                    id: entry.name,
                    name: "Extensão local inválida",
                    version: null,
                    source: "local",
                    state: "error",
                    compatibility: "unsupported",
                    permissions: [],
                    hostPermissions: [],
                    warnings: [],
                    error: errorMessage(error),
                });
            }
        }
        return { extensions, sessions: [...this.#runtimeStatus.values()].map((status) => ({ ...status })) };
    }
    isKnownExtensionId(extensionId) {
        return extension_catalog_js_1.POKEIDLE_EXTENSIONS.some((extension) => extension.id === extensionId) || LOCAL_EXTENSION_ID.test(extensionId);
    }
    async importLocalExtension(sourcePath, sourceKind) {
        if (typeof sourcePath !== "string" || !sourcePath || !(0, node_path_1.resolve)(sourcePath)) {
            throw new Error("Selecione uma pasta ou arquivo de extensão válido.");
        }
        const sourceInfo = await (0, promises_1.lstat)(sourcePath);
        if (sourceInfo.isSymbolicLink())
            throw new Error("Não é possível importar uma extensão por um link simbólico.");
        const stageRoot = await this.#createStageDirectory();
        const unpackedRoot = (0, node_path_1.join)(stageRoot, "unpacked");
        await (0, promises_1.mkdir)(unpackedRoot, { recursive: true });
        try {
            let crxPublicKey;
            if (sourceKind === "folder") {
                if (!sourceInfo.isDirectory())
                    throw new Error("A origem selecionada não é uma pasta.");
                await copyExtensionDirectory(sourcePath, unpackedRoot);
            }
            else {
                if (!sourceInfo.isFile())
                    throw new Error("A origem selecionada não é um arquivo.");
                const extension = (0, node_path_1.extname)(sourcePath).toLowerCase();
                const bytes = await readFileBounded(sourcePath);
                if (extension === ".crx") {
                    const crx = parseCrx(bytes);
                    crxPublicKey = crx.publicKey;
                    await this.#extractZipBuffer(crx.zip, unpackedRoot);
                }
                else if (extension === ".zip") {
                    await this.#extractZipBuffer(bytes, unpackedRoot);
                }
                else {
                    throw new Error("Escolha uma pasta, um arquivo .zip ou um arquivo .crx.");
                }
            }
            const extensionRoot = await findManifestRoot(unpackedRoot);
            const manifest = await readManifest(extensionRoot);
            if (crxPublicKey)
                await this.#addCrxPublicKey(extensionRoot, manifest, crxPublicKey);
            const descriptor = describeManifest(`local-${(0, node_crypto_1.randomUUID)()}`, manifest, "local");
            const localRoot = (0, node_path_1.join)(this.rootPath, "local");
            await (0, promises_1.mkdir)(localRoot, { recursive: true });
            const targetPath = (0, node_path_1.join)(localRoot, descriptor.id);
            await (0, promises_1.rename)(extensionRoot, targetPath);
            this.#packageErrors.delete(descriptor.id);
            return descriptor;
        }
        finally {
            await this.#removeStageDirectory(stageRoot);
        }
    }
    async applyToSession(group, accountId, session) {
        const loaded = this.#loadedBySession.get(session) ?? new Map();
        this.#loadedBySession.set(session, loaded);
        const wantedIds = new Set(group.extensionIds ?? []);
        for (const [extensionId, electronId] of loaded) {
            if (wantedIds.has(extensionId))
                continue;
            try {
                session.extensions.removeExtension(electronId);
            }
            catch {
                // A stale session extension does not prevent the game view from opening.
            }
            loaded.delete(extensionId);
            this.#runtimeStatus.delete(statusKey(accountId, extensionId));
        }
        for (const extensionId of wantedIds) {
            try {
                const packageDetails = await this.#ensurePackage(extensionId);
                if (!loaded.has(extensionId)) {
                    const preloaded = session.extensions.getAllExtensions().find((entry) => entry.id === extensionId);
                    if (preloaded) {
                        loaded.set(extensionId, preloaded.id);
                    }
                    else {
                        const extension = await session.extensions.loadExtension(packageDetails.path);
                        const storeExtension = extension_catalog_js_1.POKEIDLE_EXTENSIONS.some((entry) => entry.id === extensionId);
                        if (storeExtension && extension.id !== extensionId) {
                            session.extensions.removeExtension(extension.id);
                            throw new Error(`O ID carregado (${extension.id}) não corresponde ao ID da Chrome Web Store (${extensionId}).`);
                        }
                        loaded.set(extensionId, extension.id);
                    }
                }
                this.#runtimeStatus.set(statusKey(accountId, extensionId), {
                    groupId: group.id,
                    accountId,
                    extensionId,
                    state: "loaded",
                });
            }
            catch (error) {
                const message = errorMessage(error);
                this.#runtimeStatus.set(statusKey(accountId, extensionId), {
                    groupId: group.id,
                    accountId,
                    extensionId,
                    state: "error",
                    message,
                });
                this.#packageErrors.set(extensionId, message);
            }
        }
    }
    async #ensurePackage(extensionId) {
        const existing = this.#pendingPackages.get(extensionId);
        if (existing)
            return existing;
        const pending = this.#ensurePackageOnce(extensionId).finally(() => {
            if (this.#pendingPackages.get(extensionId) === pending)
                this.#pendingPackages.delete(extensionId);
        });
        this.#pendingPackages.set(extensionId, pending);
        return pending;
    }
    async #ensurePackageOnce(extensionId) {
        const storeExtension = extension_catalog_js_1.POKEIDLE_EXTENSIONS.find((extension) => extension.id === extensionId);
        if (!storeExtension) {
            if (!LOCAL_EXTENSION_ID.test(extensionId))
                throw new Error("A extensão não está cadastrada neste aplicativo.");
            const localPath = (0, node_path_1.join)(this.rootPath, "local", extensionId);
            return this.#readPackage(localPath, extensionId);
        }
        const installedPath = (0, node_path_1.join)(this.rootPath, "catalog", storeExtension.id);
        try {
            const packageDetails = await this.#readPackage(installedPath, storeExtension.id);
            const key = typeof packageDetails.manifest.key === "string" ? Buffer.from(packageDetails.manifest.key, "base64") : undefined;
            if (key && extensionIdFromPublicKey(key) === storeExtension.id) {
                this.#packageErrors.delete(extensionId);
                return packageDetails;
            }
        }
        catch (error) {
            if (!isMissingFile(error))
                this.#packageErrors.set(extensionId, errorMessage(error));
        }
        const stageRoot = await this.#createStageDirectory();
        const unpackedRoot = (0, node_path_1.join)(stageRoot, "unpacked");
        await (0, promises_1.mkdir)(unpackedRoot, { recursive: true });
        try {
            const crx = await downloadChromeWebStoreExtension(storeExtension.id);
            if (crx.extensionId !== storeExtension.id)
                throw new Error("A Chrome Web Store retornou uma extensão com outro ID.");
            await this.#extractZipBuffer(crx.zip, unpackedRoot);
            const extensionRoot = await findManifestRoot(unpackedRoot);
            const manifest = await readManifest(extensionRoot);
            await this.#addCrxPublicKey(extensionRoot, manifest, crx.publicKey);
            const actualId = extensionIdFromPublicKey(Buffer.from(String(manifest.key), "base64"));
            if (actualId !== storeExtension.id)
                throw new Error("O manifesto não corresponde à extensão solicitada na Chrome Web Store.");
            const catalogRoot = (0, node_path_1.join)(this.rootPath, "catalog");
            await (0, promises_1.mkdir)(catalogRoot, { recursive: true });
            const targetPath = (0, node_path_1.join)(catalogRoot, storeExtension.id);
            await (0, promises_1.rm)(targetPath, { recursive: true, force: true });
            await (0, promises_1.rename)(extensionRoot, targetPath);
            this.#packageErrors.delete(extensionId);
            return this.#readPackage(targetPath, storeExtension.id);
        }
        catch (error) {
            this.#packageErrors.set(extensionId, errorMessage(error));
            throw error;
        }
        finally {
            await this.#removeStageDirectory(stageRoot);
        }
    }
    async #readPackage(path, extensionId) {
        const manifest = await readManifest(path);
        const source = extension_catalog_js_1.POKEIDLE_EXTENSIONS.some((extension) => extension.id === extensionId) ? "chrome-web-store" : "local";
        const storeExtension = extension_catalog_js_1.POKEIDLE_EXTENSIONS.find((extension) => extension.id === extensionId);
        const descriptor = describeManifest(extensionId, manifest, source, storeExtension);
        const packageError = this.#packageErrors.get(extensionId);
        if (packageError) {
            descriptor.state = "error";
            descriptor.error = packageError;
        }
        return { path, manifest, descriptor };
    }
    async #descriptorForStoreExtension(extension) {
        const path = (0, node_path_1.join)(this.rootPath, "catalog", extension.id);
        try {
            return (await this.#readPackage(path, extension.id)).descriptor;
        }
        catch (error) {
            const failure = this.#packageErrors.get(extension.id);
            return {
                id: extension.id,
                name: extension.name,
                version: null,
                source: "chrome-web-store",
                storeUrl: extension.storeUrl,
                gameId: extension.gameId,
                state: failure ? "error" : "available",
                compatibility: extension.id === "olccbpdjdkbfgondiiaicmlifhbcggmk" ? "partial" : "supported",
                permissions: [],
                hostPermissions: [],
                warnings: extension.id === "olccbpdjdkbfgondiiaicmlifhbcggmk"
                    ? ["A extensão usa um service worker Manifest V3 e a API tabs, que têm suporte limitado no Electron."]
                    : [],
                ...(failure ? { error: failure } : {}),
            };
        }
    }
    async #addCrxPublicKey(extensionRoot, manifest, publicKey) {
        const expectedId = extensionIdFromPublicKey(publicKey);
        if (typeof manifest.key === "string") {
            const existingKey = Buffer.from(manifest.key, "base64");
            if (extensionIdFromPublicKey(existingKey) !== expectedId)
                throw new Error("A chave do manifesto não corresponde à assinatura CRX.");
        }
        manifest.key = publicKey.toString("base64");
        await (0, promises_1.writeFile)((0, node_path_1.join)(extensionRoot, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`, { mode: 0o600 });
    }
    async #extractZipBuffer(zip, outputDirectory) {
        assertSafeZipArchive(zip);
        const zipPath = (0, node_path_1.join)((0, node_path_1.dirname)(outputDirectory), `extension-${(0, node_crypto_1.randomUUID)()}.zip`);
        await (0, promises_1.writeFile)(zipPath, zip, { mode: 0o600 });
        try {
            if (process.platform === "linux") {
                await execFileAsync("/usr/bin/unzip", ["-oq", zipPath, "-d", outputDirectory], {
                    timeout: 30_000,
                    maxBuffer: 1024 * 1024,
                });
            }
            else {
                const { default: extractZip } = await import("@electron-internal/extract-zip");
                await extractZip(zipPath, { dir: outputDirectory });
            }
        }
        catch (error) {
            throw new Error(`Não foi possível extrair a extensão: ${errorMessage(error)}`);
        }
        finally {
            await (0, promises_1.rm)(zipPath, { force: true });
        }
    }
    async #createStageDirectory() {
        await (0, promises_1.mkdir)(this.rootPath, { recursive: true });
        return (0, promises_1.mkdtemp)((0, node_path_1.join)(this.rootPath, ".staging-"));
    }
    async #removeStageDirectory(path) {
        const target = (0, node_path_1.resolve)(path);
        const root = (0, node_path_1.resolve)(this.rootPath) + node_path_1.sep;
        if (!target.startsWith(root) || (0, node_path_1.basename)(target).startsWith(".staging-") === false) {
            throw new Error("Recusa ao remover uma pasta temporária fora do armazenamento de extensões.");
        }
        await (0, promises_1.rm)(target, { recursive: true, force: true });
    }
}
exports.GameExtensionManager = GameExtensionManager;
function assertSafeZipArchive(zip) {
    if (zip.length < 22 || zip.length > MAX_EXTENSION_BYTES)
        throw new Error("O pacote compactado tem um tamanho inválido.");
    const minimumEnd = Math.max(0, zip.length - 65_557);
    let endRecord = -1;
    for (let offset = zip.length - 22; offset >= minimumEnd; offset -= 1) {
        if (zip.readUInt32LE(offset) === 0x06054b50
            && offset + 22 + zip.readUInt16LE(offset + 20) === zip.length) {
            endRecord = offset;
            break;
        }
    }
    if (endRecord < 0)
        throw new Error("O arquivo não contém um diretório ZIP válido.");
    const disk = zip.readUInt16LE(endRecord + 4);
    const centralDisk = zip.readUInt16LE(endRecord + 6);
    const diskEntries = zip.readUInt16LE(endRecord + 8);
    const entryCount = zip.readUInt16LE(endRecord + 10);
    const centralSize = zip.readUInt32LE(endRecord + 12);
    const centralOffset = zip.readUInt32LE(endRecord + 16);
    const commentLength = zip.readUInt16LE(endRecord + 20);
    if (disk !== 0 || centralDisk !== 0 || diskEntries !== entryCount
        || entryCount === 0 || entryCount === 0xffff || centralSize === 0xffffffff || centralOffset === 0xffffffff
        || entryCount > MAX_EXTENSION_FILES || endRecord + 22 + commentLength !== zip.length
        || centralOffset + centralSize !== endRecord) {
        throw new Error("O ZIP usa volumes ou estruturas fora dos limites aceitos.");
    }
    const names = new Set();
    let cursor = centralOffset;
    let totalUncompressedBytes = 0;
    for (let index = 0; index < entryCount; index += 1) {
        if (cursor + 46 > endRecord || zip.readUInt32LE(cursor) !== 0x02014b50) {
            throw new Error("O diretório central do ZIP está incompleto.");
        }
        const flags = zip.readUInt16LE(cursor + 8);
        const method = zip.readUInt16LE(cursor + 10);
        const compressedSize = zip.readUInt32LE(cursor + 20);
        const uncompressedSize = zip.readUInt32LE(cursor + 24);
        const nameLength = zip.readUInt16LE(cursor + 28);
        const extraLength = zip.readUInt16LE(cursor + 30);
        const entryCommentLength = zip.readUInt16LE(cursor + 32);
        const externalAttributes = zip.readUInt32LE(cursor + 38);
        const localHeaderOffset = zip.readUInt32LE(cursor + 42);
        const entryEnd = cursor + 46 + nameLength + extraLength + entryCommentLength;
        if (entryEnd > endRecord || localHeaderOffset >= centralOffset || (flags & 0x41) !== 0
            || (method !== 0 && method !== 8) || compressedSize > MAX_EXTENSION_BYTES
            || uncompressedSize > MAX_EXTENSION_BYTES) {
            throw new Error("O ZIP contém uma entrada criptografada, truncada ou fora dos formatos aceitos.");
        }
        const fileType = (externalAttributes >>> 16) & 0xf000;
        if (fileType !== 0 && fileType !== 0x8000 && fileType !== 0x4000) {
            throw new Error("O ZIP contém um arquivo especial que não pode ser instalado como extensão.");
        }
        totalUncompressedBytes += uncompressedSize;
        if (totalUncompressedBytes > MAX_EXTENSION_BYTES)
            throw new Error("O conteúdo extraído ultrapassa o limite de tamanho permitido.");
        let name;
        try {
            name = new TextDecoder("utf-8", { fatal: true }).decode(zip.subarray(cursor + 46, cursor + 46 + nameLength));
        }
        catch {
            throw new Error("O ZIP contém um nome de arquivo inválido.");
        }
        const normalizedName = name.replaceAll("\\", "/");
        const segments = normalizedName.split("/").filter(Boolean);
        if (!name || name.includes("\0") || normalizedName.startsWith("/") || /^[a-z]:/i.test(normalizedName)
            || segments.some((segment) => segment === "." || segment === "..")) {
            throw new Error("O ZIP contém um caminho de arquivo fora da pasta da extensão.");
        }
        const canonicalName = normalizedName.replace(/\/$/, "");
        if (names.has(canonicalName))
            throw new Error("O ZIP contém nomes de arquivo duplicados.");
        names.add(canonicalName);
        cursor = entryEnd;
    }
    if (cursor !== centralOffset + centralSize)
        throw new Error("O diretório central do ZIP não corresponde ao número de arquivos.");
}
function describeManifest(id, manifest, source, storeExtension) {
    const permissions = stringList(manifest.permissions);
    const hostPermissions = stringList(manifest.host_permissions);
    const warnings = [];
    if (manifest.manifest_version !== 2 && manifest.manifest_version !== 3) {
        warnings.push(`Manifest V${String(manifest.manifest_version)} não é suportado pelo Electron.`);
    }
    if (manifest.background?.service_worker) {
        warnings.push("O service worker Manifest V3 desta extensão não consta entre os recursos documentados como suportados pelo Electron.");
    }
    for (const permission of permissions) {
        if (!SUPPORTED_PERMISSIONS.has(permission)) {
            warnings.push(`A permissão “${permission}” não está na lista de APIs de extensões documentadas pelo Electron.`);
        }
        else if (SUPPORTED_PARTIAL_PERMISSIONS.has(permission)) {
            warnings.push("A API tabs tem suporte parcial no Electron.");
        }
    }
    const compatibility = manifest.manifest_version !== 2 && manifest.manifest_version !== 3
        ? "unsupported"
        : warnings.length > 0 ? "partial" : "supported";
    return {
        id,
        name: typeof manifest.name === "string" ? manifest.name : storeExtension?.name ?? "Extensão sem nome",
        version: typeof manifest.version === "string" ? manifest.version : null,
        source,
        ...(storeExtension ? { storeUrl: storeExtension.storeUrl, gameId: storeExtension.gameId } : {}),
        state: "installed",
        compatibility,
        permissions,
        hostPermissions,
        warnings: [...new Set(warnings)],
    };
}
async function readManifest(path) {
    const parsed = JSON.parse(await (0, promises_1.readFile)((0, node_path_1.join)(path, "manifest.json"), "utf8"));
    if (!isManifest(parsed))
        throw new Error("O manifesto da extensão precisa de nome, versão e Manifest V2 ou V3.");
    return parsed;
}
function isManifest(value) {
    if (typeof value !== "object" || value === null)
        return false;
    const manifest = value;
    return typeof manifest.name === "string"
        && typeof manifest.version === "string"
        && (manifest.manifest_version === 2 || manifest.manifest_version === 3);
}
function stringList(value) {
    return Array.isArray(value) ? value.filter((item) => typeof item === "string") : [];
}
async function findManifestRoot(directory) {
    const manifestPath = (0, node_path_1.join)(directory, "manifest.json");
    if (await pathExists(manifestPath))
        return directory;
    const entries = await (0, promises_1.readdir)(directory, { withFileTypes: true });
    const candidates = entries.filter((entry) => entry.isDirectory()).map((entry) => (0, node_path_1.join)(directory, entry.name));
    const roots = [];
    for (const candidate of candidates)
        if (await pathExists((0, node_path_1.join)(candidate, "manifest.json")))
            roots.push(candidate);
    if (roots.length === 1)
        return roots[0];
    throw new Error("Não encontrei um manifest.json na raiz da extensão selecionada.");
}
async function copyExtensionDirectory(source, destination) {
    let totalBytes = 0;
    let totalFiles = 0;
    const walk = async (from, to) => {
        await (0, promises_1.mkdir)(to, { recursive: true });
        for (const entry of await (0, promises_1.readdir)(from, { withFileTypes: true })) {
            const sourcePath = (0, node_path_1.join)(from, entry.name);
            const destinationPath = (0, node_path_1.join)(to, entry.name);
            if (entry.isSymbolicLink())
                throw new Error("Pastas de extensão não podem conter links simbólicos.");
            if (entry.isDirectory()) {
                await walk(sourcePath, destinationPath);
            }
            else if (entry.isFile()) {
                const info = await (0, promises_1.stat)(sourcePath);
                totalBytes += info.size;
                totalFiles += 1;
                if (totalBytes > MAX_EXTENSION_BYTES || totalFiles > MAX_EXTENSION_FILES) {
                    throw new Error("A extensão ultrapassa o limite local de tamanho ou quantidade de arquivos.");
                }
                await (0, promises_1.copyFile)(sourcePath, destinationPath);
            }
            else {
                throw new Error("A pasta contém um tipo de arquivo que a extensão não pode importar.");
            }
        }
    };
    await walk(source, destination);
}
function parseCrx(bytes) {
    if (bytes.subarray(0, 4).toString("ascii") !== "Cr24" || bytes.length < 16) {
        throw new Error("O arquivo não é um pacote CRX válido.");
    }
    const version = bytes.readUInt32LE(4);
    if (version === 2) {
        const keyLength = bytes.readUInt32LE(8);
        const signatureLength = bytes.readUInt32LE(12);
        const keyStart = 16;
        const zipStart = keyStart + keyLength + signatureLength;
        if (keyLength < 1 || zipStart >= bytes.length)
            throw new Error("O cabeçalho CRX v2 está incompleto.");
        const publicKey = bytes.subarray(keyStart, keyStart + keyLength);
        return { zip: bytes.subarray(zipStart), publicKey, extensionId: extensionIdFromPublicKey(publicKey) };
    }
    if (version !== 3)
        throw new Error(`O formato CRX v${version} não é compatível.`);
    const headerLength = bytes.readUInt32LE(8);
    const headerStart = 12;
    const zipStart = headerStart + headerLength;
    if (headerLength < 1 || zipStart >= bytes.length)
        throw new Error("O cabeçalho CRX v3 está incompleto.");
    const fields = readProtoFields(bytes.subarray(headerStart, zipStart));
    const signedHeader = fields.find((field) => field.number === 10000)?.bytes;
    const signedIdField = signedHeader && readProtoFields(signedHeader).find((field) => field.number === 1)?.bytes;
    const signedId = signedIdField && extensionIdFromBytes(signedIdField);
    const publicKeys = fields
        .filter((field) => field.number === 2 || field.number === 3)
        .flatMap((field) => readProtoFields(field.bytes ?? Buffer.alloc(0)))
        .filter((field) => field.number === 1 && field.bytes)
        .map((field) => field.bytes);
    const matchingKey = publicKeys.find((key) => extensionIdFromPublicKey(key) === signedId);
    if (!signedId || !matchingKey)
        throw new Error("Não foi possível conferir a identidade do pacote CRX v3.");
    return { zip: bytes.subarray(zipStart), publicKey: matchingKey, extensionId: signedId };
}
function readProtoFields(bytes) {
    const fields = [];
    let offset = 0;
    while (offset < bytes.length) {
        const tag = readVarint(bytes, offset);
        offset = tag.next;
        const number = Math.floor(tag.value / 8);
        const wireType = tag.value % 8;
        if (number < 1)
            throw new Error("O cabeçalho CRX contém um campo Protobuf inválido.");
        if (wireType === 0) {
            offset = readVarint(bytes, offset).next;
        }
        else if (wireType === 1) {
            offset += 8;
        }
        else if (wireType === 2) {
            const length = readVarint(bytes, offset);
            offset = length.next;
            const end = offset + length.value;
            if (end > bytes.length)
                throw new Error("O cabeçalho CRX está truncado.");
            fields.push({ number, bytes: bytes.subarray(offset, end) });
            offset = end;
        }
        else if (wireType === 5) {
            offset += 4;
        }
        else {
            throw new Error("O cabeçalho CRX usa um campo Protobuf desconhecido.");
        }
        if (offset > bytes.length)
            throw new Error("O cabeçalho CRX está truncado.");
    }
    return fields;
}
function readVarint(bytes, start) {
    let value = 0;
    let multiplier = 1;
    let offset = start;
    for (let count = 0; count < 8 && offset < bytes.length; count += 1) {
        const byte = bytes[offset++];
        value += (byte & 0x7f) * multiplier;
        if ((byte & 0x80) === 0)
            return { value, next: offset };
        multiplier *= 128;
    }
    throw new Error("O cabeçalho CRX contém um número Protobuf inválido.");
}
function extensionIdFromPublicKey(publicKey) {
    if (publicKey.length < 1)
        throw new Error("A chave pública CRX está vazia.");
    return extensionIdFromBytes((0, node_crypto_1.createHash)("sha256").update(publicKey).digest().subarray(0, 16));
}
function extensionIdFromBytes(bytes) {
    if (bytes.length !== 16)
        throw new Error("O ID CRX precisa conter 16 bytes.");
    let id = "";
    for (const byte of bytes)
        id += String.fromCharCode(97 + (byte >> 4), 97 + (byte & 0x0f));
    return id;
}
async function downloadChromeWebStoreExtension(extensionId) {
    const url = new URL("https://clients2.google.com/service/update2/crx");
    url.searchParams.set("response", "redirect");
    url.searchParams.set("prodversion", process.versions.chrome ?? "132.0.0.0");
    url.searchParams.set("acceptformat", "crx3");
    url.searchParams.set("x", `id=${extensionId}&installsource=ondemand&uc`);
    const response = await fetch(url, { signal: AbortSignal.timeout(30_000) });
    if (!response.ok || !response.body)
        throw new Error(`A Chrome Web Store respondeu HTTP ${response.status}.`);
    const responseHost = new URL(response.url).hostname;
    if (responseHost !== "clients2.google.com" && responseHost !== "clients2.googleusercontent.com") {
        throw new Error("O download não veio do domínio de distribuição da Google.");
    }
    const reader = response.body.getReader();
    const chunks = [];
    let length = 0;
    try {
        while (true) {
            const result = await reader.read();
            if (result.done)
                break;
            length += result.value.byteLength;
            if (length > MAX_EXTENSION_BYTES) {
                await reader.cancel();
                throw new Error("O pacote baixado ultrapassa o limite de tamanho permitido.");
            }
            chunks.push(Buffer.from(result.value));
        }
    }
    finally {
        reader.releaseLock();
    }
    const crx = parseCrx(Buffer.concat(chunks, length));
    if (crx.extensionId !== extensionId)
        throw new Error("O pacote baixado não corresponde ao ID autorizado.");
    return crx;
}
async function readFileBounded(path) {
    const info = await (0, promises_1.stat)(path);
    if (info.size < 1 || info.size > MAX_EXTENSION_BYTES)
        throw new Error("O arquivo da extensão ultrapassa o limite de tamanho permitido.");
    return (0, promises_1.readFile)(path);
}
async function pathExists(path) {
    try {
        await (0, promises_1.lstat)(path);
        return true;
    }
    catch (error) {
        if (isMissingFile(error))
            return false;
        throw error;
    }
}
function isMissingFile(error) {
    return typeof error === "object" && error !== null && "code" in error && error.code === "ENOENT";
}
function errorMessage(error) {
    return error instanceof Error ? error.message : String(error);
}
function statusKey(accountId, extensionId) {
    return `${accountId}\0${extensionId}`;
}
//# sourceMappingURL=game-extension-manager.js.map