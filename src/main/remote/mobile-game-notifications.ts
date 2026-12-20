import { createHash } from "node:crypto";
import type { GrandLineSummaryPayload } from "../games/grand-line-summary.js";
import type { PokeIdleSummaryPayload } from "../games/pokeidle-summary.js";
import type { MobilePushMessage } from "./mobile-push.js";

export interface MobileNotificationAccount {
  id: string;
  groupName: string;
  accountName: string;
  integrationId: "pokeidle" | "grand-line-idleverse";
  status: "running" | "stopped" | "starting" | "stopping" | "failed";
  summaryObservedAt: number | null;
  pokeIdleSummary: PokeIdleSummaryPayload | null;
  grandLineSummary: GrandLineSummaryPayload | null;
}

interface AccountNotificationState {
  noHuntSince: number | null;
  noHuntDelivered: boolean;
  noHuntAttemptedAt: number;
  noHuntSending: boolean;
  hasPokeBaseline: boolean;
  pokeSessionStartedAt: number | null;
  shiniesCaught: number;
  rareDrops: Map<string, number>;
}

const NO_HUNT_DELAY_MS = 5 * 60_000;
const SUMMARY_STALE_AFTER_MS = 20_000;
const RETRY_AFTER_MS = 60_000;
const KNOWN_NO_HUNT_STATES = new Set(["idle", "outside", "disconnected"]);

export class MobileGameNotificationMonitor {
  readonly #accounts = new Map<string, AccountNotificationState>();
  #voteAvailable = false;
  #voteDelivered = false;
  #voteAttemptedAt = 0;
  #voteSending = false;

  constructor(
    private readonly send: (message: MobilePushMessage) => Promise<boolean>,
    private readonly now: () => number = Date.now,
  ) {}

  update(accounts: MobileNotificationAccount[]): void {
    const now = this.now();
    const present = new Set(accounts.map((account) => account.id));
    const voteReady = new Set<string>();
    const runningPokeIdle = new Set<string>();
    const freshVoteStatus = new Set<string>();

    for (const account of accounts) {
      const state = this.#accounts.get(account.id) ?? createState();
      this.#accounts.set(account.id, state);
      if (account.status !== "running") {
        state.noHuntSince = null;
        state.noHuntDelivered = false;
        state.noHuntAttemptedAt = 0;
        state.hasPokeBaseline = false;
        continue;
      }

      if (account.integrationId === "pokeidle") {
        runningPokeIdle.add(account.id);
        const summary = account.pokeIdleSummary;
        if (!summary || !isFresh(account.summaryObservedAt, now)) {
          resetNoHuntEpisode(state);
          continue;
        }
        if (typeof summary.voteAvailable === "boolean") freshVoteStatus.add(account.id);
        if (summary.voteAvailable === true) voteReady.add(account.id);
        this.#observeHunt(state, account, summary.huntState, now);
        this.#observePokeEvents(state, account, summary);
      } else {
        const summary = account.grandLineSummary;
        if (!summary || !isFresh(account.summaryObservedAt, now)) {
          resetNoHuntEpisode(state);
          continue;
        }
        this.#observeHunt(state, account, summary.huntState, now);
      }
    }

    for (const accountId of this.#accounts.keys()) {
      if (!present.has(accountId)) {
        this.#accounts.delete(accountId);
        this.#lastAccountDetails.delete(accountId);
      }
    }

    const voteStatusComplete = [...runningPokeIdle].every((accountId) => freshVoteStatus.has(accountId));
    if (voteReady.size > 0 || voteStatusComplete) {
      const voteAvailable = voteReady.size > 0;
      if (voteAvailable !== this.#voteAvailable) {
        this.#voteAvailable = voteAvailable;
        this.#voteDelivered = false;
        this.#voteAttemptedAt = 0;
      }
      if (!voteAvailable) {
        this.#voteDelivered = false;
        this.#voteAttemptedAt = 0;
      } else this.#deliverVoteReminder(now);
    }
  }

  retryPendingNotifications(): void {
    const now = this.now();
    for (const [accountId, state] of this.#accounts) {
      if (state.noHuntSince === null || state.noHuntDelivered || state.noHuntSending
        || now - state.noHuntSince < NO_HUNT_DELAY_MS
        || now - state.noHuntAttemptedAt < RETRY_AFTER_MS) continue;
      const account = this.#lastAccountDetails.get(accountId);
      if (account) this.#deliverNoHuntReminder(state, account, now);
    }
    if (this.#voteAvailable && !this.#voteDelivered && !this.#voteSending
      && now - this.#voteAttemptedAt >= RETRY_AFTER_MS) this.#deliverVoteReminder(now);
  }

  subscriptionAdded(): void {
    for (const state of this.#accounts.values()) {
      state.noHuntAttemptedAt = 0;
    }
    this.#voteAttemptedAt = 0;
    this.retryPendingNotifications();
  }

  readonly #lastAccountDetails = new Map<string, MobileNotificationAccount>();

  #observeHunt(
    state: AccountNotificationState,
    account: MobileNotificationAccount,
    huntState: string,
    now: number,
  ): void {
    this.#lastAccountDetails.set(account.id, account);
    if (huntState === "hunting") {
      state.noHuntSince = null;
      state.noHuntDelivered = false;
      state.noHuntAttemptedAt = 0;
      return;
    }
    if (!KNOWN_NO_HUNT_STATES.has(huntState)) {
      state.noHuntSince = null;
      state.noHuntDelivered = false;
      state.noHuntAttemptedAt = 0;
      return;
    }
    state.noHuntSince ??= now;
    if (now - state.noHuntSince < NO_HUNT_DELAY_MS || state.noHuntDelivered || state.noHuntSending
      || now - state.noHuntAttemptedAt < RETRY_AFTER_MS) return;
    this.#deliverNoHuntReminder(state, account, now);
  }

  #observePokeEvents(
    state: AccountNotificationState,
    account: MobileNotificationAccount,
    summary: PokeIdleSummaryPayload,
  ): void {
    const currentDrops = new Map(summary.rareDrops.map((drop) => [drop.field, drop.count]));
    const sameGameSession = state.hasPokeBaseline && state.pokeSessionStartedAt === summary.sessionStartedAt;
    if (sameGameSession) {
      if (summary.shiniesCaught > state.shiniesCaught) {
        const amount = summary.shiniesCaught - state.shiniesCaught;
        void this.#send({
          title: "Shiny capturado",
          body: `${formatAccount(account)} · ${amount > 1 ? `${amount} capturas shiny` : "captura confirmada"}.`,
          tag: `if-shiny-${stableId(account.id)}`,
        });
      }
      for (const drop of summary.rareDrops) {
        const amount = drop.count - (state.rareDrops.get(drop.field) ?? 0);
        if (amount < 1) continue;
        void this.#send({
          title: "Drop raro obtido",
          body: `${formatAccount(account)} · ${drop.name}${amount > 1 ? ` (+${amount})` : ""}.`,
          tag: `if-drop-${stableId(`${account.id}:${drop.field}`)}`,
        });
      }
    }
    state.hasPokeBaseline = true;
    state.pokeSessionStartedAt = summary.sessionStartedAt;
    state.shiniesCaught = summary.shiniesCaught;
    state.rareDrops = currentDrops;
  }

  #deliverNoHuntReminder(state: AccountNotificationState, account: MobileNotificationAccount, now: number): void {
    state.noHuntAttemptedAt = now;
    state.noHuntSending = true;
    this.#send({
      title: "Conta sem Hunt há 5 minutos",
      body: `${formatAccount(account)} ainda está sem Hunt.`,
      tag: `if-idle-${stableId(account.id)}`,
    }).then((delivered) => { state.noHuntDelivered = delivered; })
      .catch(() => {})
      .finally(() => { state.noHuntSending = false; });
  }

  #deliverVoteReminder(now: number): void {
    if (!this.#voteAvailable || this.#voteDelivered || this.#voteSending
      || now - this.#voteAttemptedAt < RETRY_AFTER_MS) return;
    this.#voteAttemptedAt = now;
    this.#voteSending = true;
    this.#send({
      title: "Voto do PokéIdle disponível",
      body: "Seu voto já pode ser feito. Abra o PokéIdle para conferir.",
      tag: "if-pokeidle-vote",
    }).then((delivered) => { this.#voteDelivered = delivered; })
      .catch(() => {})
      .finally(() => { this.#voteSending = false; });
  }

  #send(message: MobilePushMessage): Promise<boolean> {
    return this.send(message).catch(() => false);
  }
}

function createState(): AccountNotificationState {
  return {
    noHuntSince: null,
    noHuntDelivered: false,
    noHuntAttemptedAt: 0,
    noHuntSending: false,
    hasPokeBaseline: false,
    pokeSessionStartedAt: null,
    shiniesCaught: 0,
    rareDrops: new Map(),
  };
}

function resetNoHuntEpisode(state: AccountNotificationState): void {
  state.noHuntSince = null;
  state.noHuntDelivered = false;
  state.noHuntAttemptedAt = 0;
}

function isFresh(observedAt: number | null | undefined, now: number): boolean {
  return Number.isSafeInteger(observedAt) && observedAt! <= now + 5_000 && now - observedAt! <= SUMMARY_STALE_AFTER_MS;
}

function formatAccount(account: MobileNotificationAccount): string {
  return `${account.groupName} · ${account.accountName}`.slice(0, 140);
}

function stableId(value: string): string {
  return createHash("sha256").update(value).digest("hex").slice(0, 12);
}
