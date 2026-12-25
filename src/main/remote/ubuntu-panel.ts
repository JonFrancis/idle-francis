import { libraryRevision, parseSharedLibrary } from "../runtime/game-library-sync.js";
import type { GameGroup } from "../games/game-library.js";
import { isPokeIdleAutoHuntMode } from "../games/game-library.js";
import { isHuntAccountKey, type HuntAccountPreference } from "../games/pokeidle-hunt-sync.js";
import { isPokeIdlePassSchedule } from "../games/pokeidle-pass-schedule.js";
import { validPokeIdlePassAccounts, validPokeIdlePassResultReport, type PokeIdlePassAccount, type PokeIdlePassResultReport } from "../games/pokeidle-pass-validation.js";
import { createServer, request as proxyRequest, type IncomingHttpHeaders, type IncomingMessage, type ServerResponse } from "node:http";
import type { Duplex } from "node:stream";
import type { MobilePushService } from "./mobile-push.js";
import { isGameControlKey, isHostKind, normalizeGameKeys, validHuntAccounts, type HostControlStatus, type UbuntuHostControlCoordinator } from "../runtime/host-control.js";

export interface UbuntuPanelOptions {
  port: number;
  origin: string;
  ownerLogin: string;
  desktopPort: number;
  assets: ReadonlyMap<string, { contentType: string; body: string | Uint8Array }>;
  hostControl: Pick<UbuntuHostControlCoordinator, "snapshot" | "requestSwitch" | "pollWindows" | "acknowledgeStopped" | "acknowledgeStarted">
    & Partial<Pick<UbuntuHostControlCoordinator, "requestGameSwitch" | "setPokeIdleAutoHuntMode" | "setPokeIdlePassSchedule" | "reportPokeIdlePassResult" | "setGamePower" | "acknowledgeGamePower">>;
  pushNotifications?: Pick<MobilePushService, "publicKey" | "subscriptionCount" | "addSubscription" | "removeSubscription" | "sendTest">;
  onPushSubscriptionAdded?(): void;
  librarySync?: {
    snapshot(): GameGroup[];
    apply(revision: string, groups: GameGroup[]): Promise<GameGroup[]>;
  };
  snapshot(): unknown;
  onViewingChanged(viewing: boolean): void;
}

export async function startUbuntuPanel(options: UbuntuPanelOptions) {
  const publicOrigin = new URL(options.origin);
  if (publicOrigin.protocol !== "https:" || !publicOrigin.hostname.endsWith(".ts.net") || publicOrigin.pathname !== "/"
    || publicOrigin.username || publicOrigin.password || publicOrigin.search || publicOrigin.hash) {
    throw new Error("Ubuntu panel requires its private Tailscale HTTPS origin");
  }
  if (!options.ownerLogin.trim() || !Number.isInteger(options.port) || options.port < 0 || options.port > 65535
    || !Number.isInteger(options.desktopPort) || options.desktopPort < 1 || options.desktopPort > 65535) {
    throw new Error("Invalid Ubuntu panel configuration");
  }
  const activeViewers = new Set<Duplex>();
  const proxySockets = new Set<Duplex>();
  let stopping = false;
  const server = createServer((request, response) => {
    if (request.url === "/health" && isLoopback(request.socket.remoteAddress)) {
      sendJson(response, 200, { status: "ready" });
      return;
    }
    const authorizationFailure = authorizationFailureReason(request);
    if (authorizationFailure) {
      sendJson(response, 403, { error: "Acesso restrito ao proprietário pelo Tailscale." }); return;
    }
    const parsedUrl = new URL(request.url ?? "/", publicOrigin);
    const path = parsedUrl.pathname;
    if (path === "/api/library-sync" && request.method === "GET") {
      if (!options.librarySync) { sendJson(response, 503, { error: "Sincronização indisponível." }); return; }
      const groups = options.librarySync.snapshot();
      sendJson(response, 200, { groups, revision: libraryRevision(groups) }); return;
    }
    if (path === "/api/library-sync" && request.method === "POST") {
      if (!options.librarySync) { sendJson(response, 503, { error: "Sincronização indisponível." }); return; }
      if (!request.headers["content-type"]?.toLowerCase().startsWith("application/json")) {
        sendJson(response, 415, { error: "Envie uma solicitação JSON." }); return;
      }
      void (async () => {
        try {
          const body = await readJsonBody(request, 1_048_576) as Record<string, unknown>;
          if (!body || typeof body.revision !== "string" || !/^[a-f0-9]{64}$/.test(body.revision))
            throw new Error("Revisão inválida.");
          const groups = await options.librarySync!.apply(body.revision, parseSharedLibrary(body.groups));
          sendJson(response, 200, { groups, revision: libraryRevision(groups) });
        } catch (error) {
          sendJson(response, 409, { error: error instanceof Error ? error.message : "Sincronização não concluída." });
        }
      })();
      return;
    }
    if (path === "/api/host-control" && request.method === "GET") {
      if (parsedUrl.searchParams.get("host") !== "windows") {
        sendJson(response, 400, { error: "Computador inválido." }); return;
      }
      void options.hostControl.pollWindows().then((status) => sendJson(response, 200, status))
        .catch(() => sendJson(response, 503, { error: "Controle do computador indisponível." }));
      return;
    }
    if (path.startsWith("/api/host-control/") && request.method === "POST") {
      void handleHostControlPost(request, response, path, options.hostControl);
      return;
    }
    if (path === "/api/notifications/config" && request.method === "GET") {
      sendJson(response, 200, {
        available: Boolean(options.pushNotifications),
        publicKey: options.pushNotifications?.publicKey ?? null,
      });
      return;
    }
    if (path === "/api/notifications/subscription" && (request.method === "POST" || request.method === "DELETE")) {
      void handlePushSubscription(request, response, options.pushNotifications, options.onPushSubscriptionAdded);
      return;
    }
    if (path === "/api/notifications/test" && request.method === "POST") {
      void handlePushNotificationTest(request, response, options.pushNotifications);
      return;
    }
    if (request.method !== "GET" && request.method !== "HEAD") { sendJson(response, 405, { error: "Método não permitido." }); return; }
    if (path === "/api/status") {
      sendJson(response, 200, { runtime: options.snapshot(), hostControl: options.hostControl.snapshot(), viewing: activeViewers.size > 0 });
      return;
    }
    if (path.startsWith("/desktop/")) {
      const upstream = proxyRequest({ host: "127.0.0.1", port: options.desktopPort, path: desktopPath(request.url ?? "/"),
        method: request.method, headers: desktopHeaders(request) }, (upstreamResponse) => {
        response.writeHead(upstreamResponse.statusCode ?? 502, { ...upstreamResponse.headers, "cache-control": "no-store", "x-frame-options": "SAMEORIGIN" });
        upstreamResponse.pipe(response);
      });
      upstream.setTimeout(10_000, () => upstream.destroy(new Error("Desktop gateway timed out")));
      upstream.on("error", () => { if (!response.headersSent) sendJson(response, 502, { error: "Visualização do Ubuntu indisponível." }); else response.destroy(); });
      response.on("close", () => upstream.destroy());
      upstream.end();
      return;
    }
    const asset = options.assets.get(path);
    if (!asset) { sendJson(response, 404, { error: "Não encontrado." }); return; }
    response.writeHead(200, { "content-type": asset.contentType, "cache-control": "no-store", "x-content-type-options": "nosniff",
      "x-frame-options": "SAMEORIGIN", "content-security-policy": "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; frame-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'self'" });
    response.end(request.method === "HEAD" ? undefined : asset.body);
  });

  function authorizationFailureReason(request: IncomingMessage): string | null {
    if (stopping) return "server-stopping";
    if (!isLoopback(request.socket.remoteAddress)) return "non-loopback";
    const host = request.headers.host;
    const localHost = `127.0.0.1:${request.socket.localPort}`;
    if (host !== publicOrigin.host && host !== localHost) return "host-mismatch";
    const login = request.headers["tailscale-user-login"];
    if (typeof login !== "string") return "identity-missing";
    if (login.toLowerCase() !== options.ownerLogin.trim().toLowerCase()) return "identity-mismatch";
    if (request.headers.origin && request.headers.origin !== publicOrigin.origin) return "origin-mismatch";
    const url = request.url;
    if (!url || !url.startsWith("/") || url.startsWith("//")) return "invalid-path";
    if (request.headers["sec-fetch-site"] === "cross-site") {
      const topLevelPanelNavigation = request.method === "GET"
        && request.headers["sec-fetch-mode"] === "navigate"
        && request.headers["sec-fetch-dest"] === "document"
        && new URL(url, publicOrigin).pathname === "/";
      if (!topLevelPanelNavigation) return "cross-site-request";
    }
    return null;
  }

  server.on("upgrade", (request, socket, head) => {
    const authorizationFailure = authorizationFailureReason(request);
    const websocketFailure = authorizationFailure
      ?? (request.headers.origin !== publicOrigin.origin ? "websocket-origin-mismatch" : null)
      ?? (new URL(request.url ?? "/", publicOrigin).pathname !== "/desktop/websockify" ? "websocket-path-mismatch" : null);
    if (websocketFailure) {
      socket.end("HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n");
      return;
    }
    const upstream = proxyRequest({ host: "127.0.0.1", port: options.desktopPort, path: "/websockify", method: "GET", headers: desktopHeaders(request) });
    upstream.on("upgrade", (result, remote, remoteHead) => {
      upstream.setTimeout(0);
      if (stopping || socket.destroyed) { remote.destroy(); return; }
      const headers = result.rawHeaders.reduce<string[]>((lines, value, index, all) => {
        if (index % 2 === 0) lines.push(`${value}: ${all[index + 1]}`);
        return lines;
      }, []);
      socket.write(`HTTP/1.1 101 Switching Protocols\r\n${headers.join("\r\n")}\r\n\r\n`);
      if (remoteHead.length) socket.write(remoteHead);
      if (head.length) remote.write(head);
      proxySockets.add(remote);
      activeViewers.add(socket);
      if (activeViewers.size === 1) options.onViewingChanged(true);
      let closed = false;
      const cleanup = () => {
        if (closed) return;
        closed = true;
        activeViewers.delete(socket);
        proxySockets.delete(remote);
        socket.destroy();
        remote.destroy();
        if (activeViewers.size === 0) options.onViewingChanged(false);
      };
      socket.once("close", cleanup);
      socket.once("end", cleanup);
      socket.once("error", cleanup);
      remote.once("close", cleanup);
      remote.once("end", cleanup);
      remote.once("error", cleanup);
      socket.pipe(remote);
      remote.pipe(socket);
    });
    upstream.setTimeout(10_000, () => upstream.destroy());
    upstream.on("response", () => socket.end("HTTP/1.1 502 Bad Gateway\r\nConnection: close\r\n\r\n"));
    upstream.on("error", () => socket.destroy());
    socket.once("close", () => upstream.destroy());
    upstream.end();
  });
  server.headersTimeout = 10_000;
  server.requestTimeout = 15_000;
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(options.port, "127.0.0.1", () => { server.removeListener("error", reject); resolve(); });
  });
  return {
    address: server.address(),
    async close() {
      stopping = true;
      for (const socket of activeViewers) socket.destroy();
      for (const socket of proxySockets) socket.destroy();
      server.closeAllConnections();
      await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    },
  };
}

async function handlePushSubscription(
  request: IncomingMessage,
  response: ServerResponse,
  pushNotifications: UbuntuPanelOptions["pushNotifications"],
  onPushSubscriptionAdded: UbuntuPanelOptions["onPushSubscriptionAdded"],
): Promise<void> {
  if (!pushNotifications) { sendJson(response, 503, { error: "Notificações móveis indisponíveis neste servidor." }); return; }
  if (!request.headers["content-type"]?.toLowerCase().startsWith("application/json")) {
    sendJson(response, 415, { error: "Envie uma solicitação JSON." }); return;
  }
  try {
    const body = await readJsonBody(request, 4_096);
    if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error("Solicitação inválida.");
    const values = body as Record<string, unknown>;
    if (request.method === "POST") {
      await pushNotifications.addSubscription(values.subscription);
      onPushSubscriptionAdded?.();
      sendJson(response, 200, { subscribed: true });
      return;
    }
    await pushNotifications.removeSubscription(values.endpoint);
    sendJson(response, 200, { subscribed: false });
  } catch (error) {
    sendJson(response, 400, { error: error instanceof Error ? error.message : "Não foi possível atualizar as notificações." });
  }
}

async function handlePushNotificationTest(
  request: IncomingMessage,
  response: ServerResponse,
  pushNotifications: UbuntuPanelOptions["pushNotifications"],
): Promise<void> {
  if (!pushNotifications) { sendJson(response, 503, { error: "Notificações móveis indisponíveis neste servidor." }); return; }
  if (!request.headers["content-type"]?.toLowerCase().startsWith("application/json")) {
    sendJson(response, 415, { error: "Envie uma solicitação JSON." }); return;
  }
  try {
    const body = await readJsonBody(request, 4_096);
    if (!body || typeof body !== "object" || Array.isArray(body) || typeof (body as Record<string, unknown>).endpoint !== "string") {
      sendJson(response, 400, { error: "Celular inscrito inválido." }); return;
    }
    const result = await pushNotifications.sendTest((body as Record<string, unknown>).endpoint);
    if (result === "sent") {
      sendJson(response, 202, { accepted: true });
    } else if (result === "not-subscribed") {
      sendJson(response, 404, { error: "Este celular não está inscrito para receber avisos." });
    } else if (result === "rate-limited") {
      sendJson(response, 429, { error: "Aguarde 30 segundos antes de pedir outro teste." });
    } else {
      sendJson(response, 502, { error: "O serviço de notificações não aceitou o teste." });
    }
  } catch (error) {
    sendJson(response, 400, { error: error instanceof Error ? error.message : "Não foi possível enviar o teste." });
  }
}

async function handleHostControlPost(
  request: IncomingMessage,
  response: ServerResponse,
  path: string,
  hostControl: UbuntuPanelOptions["hostControl"],
): Promise<void> {
  if (!request.headers["content-type"]?.toLowerCase().startsWith("application/json")) {
    sendJson(response, 415, { error: "Envie uma solicitação JSON." }); return;
  }
  try {
    const body = await readJsonBody(request);
    if (typeof body !== "object" || body === null) throw new Error("Corpo inválido.");
    const values = body as Record<string, unknown>;
    let status: HostControlStatus;
    if (path === "/api/host-control/poll") {
      if (values.host !== "windows" || !Array.isArray(values.gameKeys)) {
        sendJson(response, 400, { error: "Estado do computador inválido." }); return;
      }
      let gameKeys: string[];
      try { gameKeys = normalizeGameKeys(values.gameKeys as string[]); }
      catch (error) { sendJson(response, 400, { error: error instanceof Error ? error.message : "Lista de jogos inválida." }); return; }
      if (values.huntAccounts !== undefined && !validHuntAccounts(values.huntAccounts)) {
        sendJson(response, 400, { error: "Contas de Hunt inválidas." }); return;
      }
      status = await hostControl.pollWindows(gameKeys, values.huntAccounts as HuntAccountPreference[] | undefined);
    } else if (path === "/api/host-control/hunt") {
      if (!isHuntAccountKey(values.key) || !isPokeIdleAutoHuntMode(values.mode)) { sendJson(response, 400, { error: "Critério de Hunt inválido." }); return; }
      if (!hostControl.setPokeIdleAutoHuntMode) { sendJson(response, 503, { error: "Controle de Hunt indisponível." }); return; }
      status = await hostControl.setPokeIdleAutoHuntMode(values.key, values.mode);
    } else if (path === "/api/host-control/pokeidle-pass") {
      if (!isPokeIdlePassSchedule(values.schedule)) { sendJson(response, 400, { error: "Configuração do Passe inválida." }); return; }
      if (!validPokeIdlePassAccounts(values.accounts)) { sendJson(response, 400, { error: "Lista de contas do Passe inválida." }); return; }
      if (!hostControl.setPokeIdlePassSchedule) { sendJson(response, 503, { error: "Configuração do Passe indisponível." }); return; }
      status = await hostControl.setPokeIdlePassSchedule(values.schedule, values.accounts as PokeIdlePassAccount[]);
    } else if (path === "/api/host-control/pokeidle-pass-result") {
      if (!validPokeIdlePassResultReport(values.report)) { sendJson(response, 400, { error: "Resultado do Passe inválido." }); return; }
      if (!hostControl.reportPokeIdlePassResult) { sendJson(response, 503, { error: "Monitoramento do Passe indisponível." }); return; }
      status = await hostControl.reportPokeIdlePassResult(values.report as PokeIdlePassResultReport);
    } else if (path === "/api/host-control/power" || path === "/api/host-control/power-ack") {
      if (!isGameControlKey(values.gameKey)) { sendJson(response, 400, { error: "Jogo inválido." }); return; }
      if (path.endsWith("/power")) {
        if (typeof values.enabled !== "boolean" || !hostControl.setGamePower) {
          sendJson(response, 400, { error: "Controle de energia inválido ou indisponível." }); return;
        }
        status = await hostControl.setGamePower(values.gameKey, values.enabled);
      } else {
        if (values.host !== "windows" || typeof values.id !== "string" || values.id.length > 80 || !hostControl.acknowledgeGamePower) {
          sendJson(response, 400, { error: "Confirmação inválida." }); return;
        }
        status = await hostControl.acknowledgeGamePower("windows", values.gameKey, values.id);
      }
    } else if (path === "/api/host-control/game") {
      if (!isGameControlKey(values.gameKey) || !isHostKind(values.target)) {
        sendJson(response, 400, { error: "Jogo ou computador inválido." }); return;
      }
      if (!hostControl.requestGameSwitch) {
        sendJson(response, 503, { error: "O controle por jogo não está disponível." }); return;
      }
      status = await hostControl.requestGameSwitch(values.gameKey, values.target);
    } else if (path === "/api/host-control/switch") {
      if (!isHostKind(values.target)) { sendJson(response, 400, { error: "Computador inválido." }); return; }
      status = await hostControl.requestSwitch(values.target);
    } else if (path === "/api/host-control/stopped" || path === "/api/host-control/started") {
      if (values.host !== "windows" || typeof values.transitionId !== "string" || values.transitionId.length > 80) {
        sendJson(response, 400, { error: "Confirmação inválida." }); return;
      }
      status = path.endsWith("/stopped")
        ? await hostControl.acknowledgeStopped("windows", values.transitionId)
        : await hostControl.acknowledgeStarted("windows", values.transitionId);
    } else {
      sendJson(response, 404, { error: "Não encontrado." }); return;
    }
    sendJson(response, 200, status);
  } catch (error) {
    sendJson(response, 409, { error: error instanceof Error ? error.message : "A troca não foi concluída." });
  }
}

function readJsonBody(request: IncomingMessage, limit = 32_768): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    let tooLarge = false;
    request.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size > limit) {
        tooLarge = true;
        chunks.length = 0;
        return;
      }
      if (!tooLarge) chunks.push(chunk);
    });
    request.once("end", () => {
      if (tooLarge) { reject(new Error("Solicitação grande demais.")); return; }
      try { resolve(JSON.parse(Buffer.concat(chunks).toString("utf8"))); }
      catch { reject(new Error("JSON inválido.")); }
    });
    request.once("error", reject);
  });
}

function isLoopback(address: string | undefined): boolean {
  return address === "127.0.0.1" || address === "::1" || address === "::ffff:127.0.0.1";
}

function sendJson(response: ServerResponse, status: number, value: unknown) {
  response.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" });
  response.end(JSON.stringify(value));
}

function desktopPath(url: string): string {
  return url.slice("/desktop".length);
}

function desktopHeaders(request: IncomingMessage) {
  const headers: IncomingHttpHeaders = { ...request.headers, host: "127.0.0.1" };
  delete headers["tailscale-user-login"];
  delete headers["tailscale-user-name"];
  delete headers["tailscale-user-profile-pic"];
  delete headers.authorization;
  delete headers.cookie;
  return headers;
}
