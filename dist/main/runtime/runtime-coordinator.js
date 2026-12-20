"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.RuntimeCoordinator = void 0;
class RuntimeCoordinator {
    host;
    driver;
    #sessions = new Map();
    #operations = new Map();
    constructor(host, driver) {
        this.host = host;
        this.driver = driver;
    }
    registerSession(definition) {
        if (this.#sessions.has(definition.id)) {
            throw new Error(`Session ${definition.id} is already registered`);
        }
        const session = { ...definition, status: "stopped" };
        this.#sessions.set(session.id, session);
        return { ...session };
    }
    updateSession(definition) {
        const current = this.#requireSession(definition.id);
        const updated = { ...definition, status: current.status };
        if (current.error)
            updated.error = current.error;
        this.#sessions.set(updated.id, updated);
        return { ...updated };
    }
    unregisterSession(id) {
        const current = this.#requireSession(id);
        if (current.status !== "stopped") {
            throw new Error(`Session ${id} must be stopped before it can be removed`);
        }
        this.#sessions.delete(id);
    }
    markStoppedExternally(id) {
        const current = this.#sessions.get(id);
        if (!current || current.status === "stopping" || current.status === "stopped")
            return;
        const stopped = { ...current, status: "stopped" };
        delete stopped.error;
        this.#sessions.set(id, stopped);
    }
    startSession(id) {
        return this.#enqueue(id, () => this.#startSession(id));
    }
    async #startSession(id) {
        const current = this.#requireSession(id);
        if (current.status === "running") {
            return { ...current };
        }
        const starting = { ...current, status: "starting" };
        delete starting.error;
        this.#sessions.set(id, starting);
        try {
            await this.driver.start({ ...starting });
            if (this.#requireSession(id).status !== "starting")
                throw new Error("A sessão foi fechada durante o carregamento.");
            const running = { ...this.#requireSession(id), status: "running" };
            this.#sessions.set(id, running);
            return { ...running };
        }
        catch (error) {
            const failed = {
                ...starting,
                status: "failed",
                error: error instanceof Error ? error.message : "Session failed to start",
            };
            this.#sessions.set(id, failed);
            throw error;
        }
    }
    stopSession(id) {
        return this.#enqueue(id, () => this.#stopSession(id));
    }
    async #stopSession(id) {
        const current = this.#requireSession(id);
        if (current.status === "stopped") {
            return { ...current };
        }
        const stopping = { ...current, status: "stopping" };
        this.#sessions.set(id, stopping);
        try {
            await this.driver.stop({ ...stopping });
            const stopped = { ...stopping, status: "stopped" };
            delete stopped.error;
            this.#sessions.set(id, stopped);
            return { ...stopped };
        }
        catch (error) {
            const failed = {
                ...stopping,
                status: "failed",
                error: error instanceof Error ? error.message : "Session failed to stop",
            };
            this.#sessions.set(id, failed);
            throw error;
        }
    }
    snapshot() {
        return {
            host: this.host,
            sessions: [...this.#sessions.values()].map((session) => ({ ...session })),
        };
    }
    #enqueue(id, operation) {
        const pending = (this.#operations.get(id) ?? Promise.resolve()).then(operation);
        const tail = pending.then(() => { }, () => { });
        this.#operations.set(id, tail);
        void tail.then(() => {
            if (this.#operations.get(id) === tail)
                this.#operations.delete(id);
        });
        return pending;
    }
    #requireSession(id) {
        const session = this.#sessions.get(id);
        if (!session) {
            throw new Error(`Session ${id} is not registered`);
        }
        return session;
    }
}
exports.RuntimeCoordinator = RuntimeCoordinator;
//# sourceMappingURL=runtime-coordinator.js.map