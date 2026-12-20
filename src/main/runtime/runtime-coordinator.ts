export type HostKind = "windows" | "ubuntu";

export type SessionKind = "game" | "channel";

export type SessionStatus = "stopped" | "starting" | "running" | "stopping" | "failed";

export interface SessionDefinition {
  id: string;
  kind: SessionKind;
  label: string;
}

export interface ManagedSession extends SessionDefinition {
  status: SessionStatus;
  error?: string;
}

export interface SessionDriver {
  start(session: Readonly<ManagedSession>): Promise<void>;
  stop(session: Readonly<ManagedSession>): Promise<void>;
}

export interface RuntimeSnapshot {
  host: HostKind;
  sessions: ManagedSession[];
}

export class RuntimeCoordinator {
  readonly #sessions = new Map<string, ManagedSession>();
  readonly #operations = new Map<string, Promise<unknown>>();

  constructor(
    private readonly host: HostKind,
    private readonly driver: SessionDriver,
  ) {}

  registerSession(definition: SessionDefinition): ManagedSession {
    if (this.#sessions.has(definition.id)) {
      throw new Error(`Session ${definition.id} is already registered`);
    }

    const session: ManagedSession = { ...definition, status: "stopped" };
    this.#sessions.set(session.id, session);
    return { ...session };
  }

  updateSession(definition: SessionDefinition): ManagedSession {
    const current = this.#requireSession(definition.id);
    const updated: ManagedSession = { ...definition, status: current.status };
    if (current.error) updated.error = current.error;
    this.#sessions.set(updated.id, updated);
    return { ...updated };
  }

  unregisterSession(id: string): void {
    const current = this.#requireSession(id);
    if (current.status !== "stopped") {
      throw new Error(`Session ${id} must be stopped before it can be removed`);
    }
    this.#sessions.delete(id);
  }

  markStoppedExternally(id: string): void {
    const current = this.#sessions.get(id);
    if (!current || current.status === "stopping" || current.status === "stopped") return;
    const stopped: ManagedSession = { ...current, status: "stopped" };
    delete stopped.error;
    this.#sessions.set(id, stopped);
  }

  startSession(id: string): Promise<ManagedSession> {
    return this.#enqueue(id, () => this.#startSession(id));
  }

  async #startSession(id: string): Promise<ManagedSession> {
    const current = this.#requireSession(id);
    if (current.status === "running") {
      return { ...current };
    }

    const starting: ManagedSession = { ...current, status: "starting" };
    delete starting.error;
    this.#sessions.set(id, starting);

    try {
      await this.driver.start({ ...starting });
      if (this.#requireSession(id).status !== "starting") throw new Error("A sessão foi fechada durante o carregamento.");
      const running: ManagedSession = { ...this.#requireSession(id), status: "running" };
      this.#sessions.set(id, running);
      return { ...running };
    } catch (error) {
      const failed: ManagedSession = {
        ...starting,
        status: "failed",
        error: error instanceof Error ? error.message : "Session failed to start",
      };
      this.#sessions.set(id, failed);
      throw error;
    }
  }

  stopSession(id: string): Promise<ManagedSession> {
    return this.#enqueue(id, () => this.#stopSession(id));
  }

  async #stopSession(id: string): Promise<ManagedSession> {
    const current = this.#requireSession(id);
    if (current.status === "stopped") {
      return { ...current };
    }

    const stopping: ManagedSession = { ...current, status: "stopping" };
    this.#sessions.set(id, stopping);

    try {
      await this.driver.stop({ ...stopping });
      const stopped: ManagedSession = { ...stopping, status: "stopped" };
      delete stopped.error;
      this.#sessions.set(id, stopped);
      return { ...stopped };
    } catch (error) {
      const failed: ManagedSession = {
        ...stopping,
        status: "failed",
        error: error instanceof Error ? error.message : "Session failed to stop",
      };
      this.#sessions.set(id, failed);
      throw error;
    }
  }

  snapshot(): RuntimeSnapshot {
    return {
      host: this.host,
      sessions: [...this.#sessions.values()].map((session) => ({ ...session })),
    };
  }

  #enqueue(id: string, operation: () => Promise<ManagedSession>): Promise<ManagedSession> {
    const pending = (this.#operations.get(id) ?? Promise.resolve()).then(operation);
    const tail = pending.then(() => {}, () => {});
    this.#operations.set(id, tail);
    void tail.then(() => {
      if (this.#operations.get(id) === tail) this.#operations.delete(id);
    });
    return pending;
  }

  #requireSession(id: string): ManagedSession {
    const session = this.#sessions.get(id);
    if (!session) {
      throw new Error(`Session ${id} is not registered`);
    }
    return session;
  }
}
