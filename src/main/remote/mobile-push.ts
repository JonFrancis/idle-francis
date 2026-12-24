import { chmod, mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { join } from "node:path";
import { generateVAPIDKeys, sendNotification, setVapidDetails, type PushSubscription, type VapidKeys } from "web-push";

export interface MobilePushMessage {
  title: string;
  body: string;
  tag: string;
}

export type MobilePushTestResult = "sent" | "not-subscribed" | "rate-limited" | "failed";

interface StoredPushState {
  version: 1;
  keys: VapidKeys;
  subscriptions: PushSubscription[];
}

const MAX_SUBSCRIPTIONS = 10;
const PUSH_TIMEOUT_MS = 8_000;

export class MobilePushService {
  readonly publicKey: string;
  readonly #subscriptions = new Map<string, PushSubscription>();
  readonly #testSentAt = new Map<string, number>();
  #writeQueue: Promise<void> = Promise.resolve();

  private constructor(
    private readonly filePath: string,
    private readonly subject: string,
    private readonly keys: VapidKeys,
    subscriptions: PushSubscription[],
  ) {
    this.publicKey = keys.publicKey;
    for (const subscription of subscriptions) this.#subscriptions.set(subscription.endpoint, subscription);
    setVapidDetails(subject, keys.publicKey, keys.privateKey);
  }

  static async open(directory: string, subject: string): Promise<MobilePushService> {
    const filePath = join(directory, "push-state.json");
    await mkdir(directory, { recursive: true, mode: 0o700 });
    await chmod(directory, 0o700);

    let state: StoredPushState;
    try {
      const parsed: unknown = JSON.parse(await readFile(filePath, "utf8"));
      if (!isStoredPushState(parsed)) throw new Error("Mobile push state file is invalid.");
      state = parsed;
      state.subscriptions = state.subscriptions.filter(isPushSubscription).slice(0, MAX_SUBSCRIPTIONS);
    } catch (error) {
      if (isFileMissing(error)) {
        state = { version: 1, keys: generateVAPIDKeys(), subscriptions: [] };
      } else throw error;
    }

    const service = new MobilePushService(filePath, subject, state.keys, state.subscriptions);
    if (!await fileExists(filePath)) await service.#save();
    return service;
  }

  get subscriptionCount(): number {
    return this.#subscriptions.size;
  }

  async addSubscription(value: unknown): Promise<void> {
    if (!isPushSubscription(value)) throw new Error("Assinatura de notificação inválida.");
    if (!this.#subscriptions.has(value.endpoint) && this.#subscriptions.size >= MAX_SUBSCRIPTIONS) {
      throw new Error("Limite de celulares inscritos atingido.");
    }
    this.#subscriptions.set(value.endpoint, value);
    await this.#save();
  }

  async removeSubscription(endpoint: unknown): Promise<void> {
    if (typeof endpoint !== "string" || !isAllowedPushEndpoint(endpoint)) {
      throw new Error("Assinatura de notificação inválida.");
    }
    if (!this.#subscriptions.delete(endpoint)) return;
    await this.#save();
  }

  async send(message: MobilePushMessage): Promise<boolean> {
    return this.#sendTo([...this.#subscriptions.values()], message);
  }

  async sendTest(endpoint: unknown): Promise<MobilePushTestResult> {
    if (typeof endpoint !== "string" || !isAllowedPushEndpoint(endpoint)) return "not-subscribed";
    const subscription = this.#subscriptions.get(endpoint);
    if (!subscription) return "not-subscribed";
    const now = Date.now();
    if (now - (this.#testSentAt.get(endpoint) ?? 0) < 30_000) return "rate-limited";
    this.#testSentAt.set(endpoint, now);
    const delivered = await this.#sendTo([subscription], {
      title: "Teste do Idle Francis",
      body: "Se você recebeu isto, as notificações no celular estão funcionando.",
      tag: "idle-francis-test",
    });
    return delivered ? "sent" : "failed";
  }

  async #sendTo(subscriptions: PushSubscription[], message: MobilePushMessage): Promise<boolean> {
    const payload = JSON.stringify({
      title: message.title.slice(0, 100),
      body: message.body.slice(0, 240),
      tag: message.tag.slice(0, 32),
    });
    if (subscriptions.length === 0) return false;
    const results = await Promise.allSettled(subscriptions.map(async (subscription) => {
      try {
        await sendNotification(subscription, payload, {
          TTL: 1_800,
          urgency: "high",
          timeout: PUSH_TIMEOUT_MS,
          vapidDetails: { subject: this.subject, ...this.keys },
        });
        return { accepted: true, expired: false };
      } catch (error) {
        const status = typeof error === "object" && error !== null && "statusCode" in error
          ? Number((error as { statusCode?: unknown }).statusCode)
          : null;
        if (status === 404 || status === 410) return { accepted: false, expired: true };
        console.warn(`Falha ao enviar notificação móvel (HTTP ${status ?? "indisponível"}).`);
        return { accepted: false, expired: false };
      }
    }));
    const expired = results.flatMap((result, index) => result.status === "fulfilled" && result.value.expired
      ? [subscriptions[index]?.endpoint]
      : []).filter((endpoint): endpoint is string => typeof endpoint === "string");
    if (expired.length > 0) {
      for (const endpoint of expired) this.#subscriptions.delete(endpoint);
      await this.#save();
    }
    return results.some((result) => result.status === "fulfilled" && result.value.accepted);
  }

  async #save(): Promise<void> {
    const snapshot: StoredPushState = {
      version: 1,
      keys: this.keys,
      subscriptions: [...this.#subscriptions.values()],
    };
    const operation = this.#writeQueue.then(async () => {
      const temporaryPath = `${this.filePath}.${randomUUID()}.tmp`;
      try {
        await writeFile(temporaryPath, `${JSON.stringify(snapshot, null, 2)}\n`, { mode: 0o600 });
        await chmod(temporaryPath, 0o600);
        await rename(temporaryPath, this.filePath);
      } finally {
        await rm(temporaryPath, { force: true }).catch(() => {});
      }
    });
    this.#writeQueue = operation.catch(() => {});
    await operation;
  }
}

function isStoredPushState(value: unknown): value is StoredPushState {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const state = value as Record<string, unknown>;
  if (state.version !== 1 || !state.keys || typeof state.keys !== "object") return false;
  const keys = state.keys as Record<string, unknown>;
  if (!isVapidKey(keys.publicKey, 80, 100) || !isVapidKey(keys.privateKey, 40, 60)) return false;
  return Array.isArray(state.subscriptions);
}

function isVapidKey(value: unknown, minimum: number, maximum: number): value is string {
  return typeof value === "string" && value.length >= minimum && value.length <= maximum
    && /^[A-Za-z0-9_-]+$/.test(value);
}

function isPushSubscription(value: unknown): value is PushSubscription {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const subscription = value as Record<string, unknown>;
  if (typeof subscription.endpoint !== "string" || !isAllowedPushEndpoint(subscription.endpoint)) return false;
  if (!subscription.keys || typeof subscription.keys !== "object" || Array.isArray(subscription.keys)) return false;
  const keys = subscription.keys as Record<string, unknown>;
  return typeof keys.p256dh === "string" && /^[A-Za-z0-9_-]{40,120}$/.test(keys.p256dh)
    && typeof keys.auth === "string" && /^[A-Za-z0-9_-]{16,80}$/.test(keys.auth);
}

function isAllowedPushEndpoint(value: string): boolean {
  try {
    const endpoint = new URL(value);
    if (endpoint.protocol !== "https:" || endpoint.username || endpoint.password || endpoint.port) return false;
    const host = endpoint.hostname.toLowerCase();
    return host === "fcm.googleapis.com"
      || host === "web.push.apple.com"
      || host === "push.services.mozilla.com"
      || host.endsWith(".push.services.mozilla.com");
  } catch {
    return false;
  }
}

function isFileMissing(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error
    && (error as { code?: unknown }).code === "ENOENT";
}

async function fileExists(path: string): Promise<boolean> {
  try {
    await readFile(path);
    return true;
  } catch (error) {
    if (isFileMissing(error)) return false;
    throw error;
  }
}
