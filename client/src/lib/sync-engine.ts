import * as Y from "yjs";
import { apiFetch, ApiError, apiUrl } from "./api";
import { base64ToBytes, bytesToBase64 } from "./base64";
import type { DocumentRole } from "./documents";

export type Collaborator = { id: string; name: string };

export type SyncResult = {
  update: string | null;
  revision: number;
  title: string;
  role: DocumentRole;
  collaborators?: Collaborator[];
};

export type SaveStatus =
  | { state: "saved" }
  | { state: "unsaved" }
  | { state: "saving" }
  | { state: "error"; message: string };

const EMPTY_STATE_VECTOR = "AA==";
const REMOTE_ORIGIN = "remote-sync";

const POLL_INTERVAL_MS = 1000;
const IDLE_POLL_INTERVAL_MS = 3000;
const BACKGROUND_POLL_INTERVAL_MS = 10_000;
const IDLE_AFTER_MS = 30_000;
const PUSH_DELAY_MS = 300;
const PRESENCE_INTERVAL_MS = 5000;
const MAX_BACKOFF_MS = 8000;
const FAILURES_BEFORE_OFFLINE_NOTICE = 3;

export type CollabSession = {
  ydoc: Y.Doc;
  acked: Uint8Array;
  dirty: boolean;
  pendingTitle: string | null;
  revision: number;
  onLocalChange: (() => void) | null;
};

export function createCollabSession(initial: {
  ydocState: string;
  revision: number;
}): CollabSession {
  const ydoc = new Y.Doc();
  Y.applyUpdate(ydoc, base64ToBytes(initial.ydocState), REMOTE_ORIGIN);
  const session: CollabSession = {
    ydoc,
    acked: Y.encodeStateVector(ydoc),
    dirty: false,
    pendingTitle: null,
    revision: initial.revision,
    onLocalChange: null,
  };
  ydoc.on("update", (_update: Uint8Array, origin: unknown) => {
    if (origin === REMOTE_ORIGIN) return;
    session.dirty = true;
    session.onLocalChange?.();
  });
  return session;
}

export function queueTitle(session: CollabSession, title: string): void {
  session.pendingTitle = title;
  session.onLocalChange?.();
}

type EngineOptions = {
  documentId: string;
  session: CollabSession;
  canWrite: boolean;
  role: DocumentRole;
  onStatus: (status: SaveStatus) => void;
  onRemoteTitle: (title: string) => void;
  onCollaborators: (collaborators: Collaborator[]) => void;
  onAccessChanged: () => void;
};

export class SyncEngine {
  private readonly options: EngineOptions;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private dueAt = Number.POSITIVE_INFINITY;
  private running: Promise<boolean> | null = null;
  private stopped = false;
  private halted = false;
  private failures = 0;
  private lastPresenceAt = 0;
  private lastActivityAt = Date.now();

  constructor(options: EngineOptions) {
    this.options = options;
  }

  start(): void {
    this.options.session.onLocalChange = this.handleLocalChange;
    document.addEventListener("visibilitychange", this.handleVisibility);
    window.addEventListener("pagehide", this.announceLeaving);
    if (this.hasPending()) this.emitStatus({ state: "unsaved" });
    this.scheduleWithin(0);
  }

  stop(): void {
    const { session } = this.options;
    if (session.onLocalChange === this.handleLocalChange) {
      session.onLocalChange = null;
    }
    document.removeEventListener("visibilitychange", this.handleVisibility);
    window.removeEventListener("pagehide", this.announceLeaving);
    this.clearTimer();
    this.stopped = true;
    this.lastPresenceAt = Number.MAX_SAFE_INTEGER;
    if (this.hasPending() && !this.halted) void this.sync();
    this.announceLeaving();
  }

  private announceLeaving = (): void => {
    const body = JSON.stringify({
      leave: true,
      stateVector: EMPTY_STATE_VECTOR,
    });
    const url = apiUrl(`/api/documents/${this.options.documentId}/sync`);
    try {
      void fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
        credentials: "include",
        keepalive: true,
      });
    } catch {
      /* presence expires on its own */
    }
  };

  async flush(): Promise<boolean> {
    while (this.hasPending() || this.running) {
      if (this.halted) return false;
      if (!(await this.sync())) return false;
    }
    return true;
  }

  private hasPending(): boolean {
    const { session, canWrite } = this.options;
    return canWrite && (session.dirty || session.pendingTitle !== null);
  }

  private emitStatus(status: SaveStatus): void {
    if (!this.stopped) this.options.onStatus(status);
  }

  private handleLocalChange = (): void => {
    this.lastActivityAt = Date.now();
    if (!this.running) this.emitStatus({ state: "unsaved" });
    this.scheduleWithin(PUSH_DELAY_MS);
  };

  private handleVisibility = (): void => {
    if (document.visibilityState === "visible") this.scheduleWithin(0);
  };

  private clearTimer(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.dueAt = Number.POSITIVE_INFINITY;
  }

  private scheduleWithin(delay: number): void {
    if (this.stopped || this.halted) return;
    const due = Date.now() + delay;
    if (this.timer && this.dueAt <= due) return;
    this.clearTimer();
    this.dueAt = due;
    this.timer = setTimeout(this.tick, delay);
  }

  private tick = async (): Promise<void> => {
    this.clearTimer();
    if (this.stopped || this.halted) return;
    const ok = await this.sync();
    this.scheduleWithin(this.nextDelay(ok));
  };

  private nextDelay(ok: boolean): number {
    if (!ok) {
      return Math.min(POLL_INTERVAL_MS * 2 ** this.failures, MAX_BACKOFF_MS);
    }
    if (this.hasPending()) return PUSH_DELAY_MS;
    if (document.visibilityState === "hidden") {
      return BACKGROUND_POLL_INTERVAL_MS;
    }
    const idle = Date.now() - this.lastActivityAt > IDLE_AFTER_MS;
    return idle ? IDLE_POLL_INTERVAL_MS : POLL_INTERVAL_MS;
  }

  private sync(): Promise<boolean> {
    this.running ??= this.round().finally(() => {
      this.running = null;
    });
    return this.running;
  }

  private async round(): Promise<boolean> {
    const { session, canWrite, documentId } = this.options;
    const { ydoc } = session;

    const sendingEdits = canWrite && session.dirty;
    const sendingTitle = canWrite ? session.pendingTitle : null;
    session.dirty = false;
    session.pendingTitle = null;
    const vectorAtSend = Y.encodeStateVector(ydoc);
    const update = sendingEdits
      ? Y.encodeStateAsUpdate(ydoc, session.acked)
      : undefined;
    const pushing = sendingEdits || sendingTitle !== null;
    const wantsPresence = Date.now() - this.lastPresenceAt >= PRESENCE_INTERVAL_MS;

    if (pushing) this.emitStatus({ state: "saving" });

    try {
      const result = await apiFetch<SyncResult>(
        `/api/documents/${documentId}/sync`,
        {
          method: "POST",
          body: JSON.stringify({
            update: update ? bytesToBase64(update) : undefined,
            stateVector: bytesToBase64(vectorAtSend),
            title: sendingTitle ?? undefined,
            revision: session.revision,
            presence: wantsPresence || undefined,
          }),
        },
      );

      if (result.update) {
        Y.applyUpdate(ydoc, base64ToBytes(result.update), REMOTE_ORIGIN);
        this.lastActivityAt = Date.now();
      }
      session.acked = session.dirty
        ? vectorAtSend
        : Y.encodeStateVector(ydoc);
      session.revision = result.revision;
      this.failures = 0;

      if (this.stopped) return true;
      if (wantsPresence) {
        this.lastPresenceAt = Date.now();
        this.options.onCollaborators(result.collaborators ?? []);
      }
      if (session.pendingTitle === null) {
        this.options.onRemoteTitle(result.title);
      }
      if (result.role !== this.options.role) this.options.onAccessChanged();
      this.emitStatus(
        this.hasPending() ? { state: "unsaved" } : { state: "saved" },
      );
      return true;
    } catch (error) {
      if (sendingEdits) session.dirty = true;
      if (sendingTitle !== null && session.pendingTitle === null) {
        session.pendingTitle = sendingTitle;
      }
      this.failures += 1;
      if (this.stopped) return false;

      const status = error instanceof ApiError ? error.status : 0;
      const message =
        error instanceof ApiError
          ? error.message
          : "Could not sync. Check your connection.";

      if (status === 403 || status === 404) {
        this.halted = true;
        this.options.onAccessChanged();
        return false;
      }
      if (status === 400) {
        this.halted = true;
        this.emitStatus({
          state: "error",
          message: `${message} Reload the page to continue.`,
        });
        return false;
      }
      if (this.hasPending()) {
        this.emitStatus({ state: "error", message });
      } else if (this.failures >= FAILURES_BEFORE_OFFLINE_NOTICE) {
        this.emitStatus({
          state: "error",
          message: "Connection lost. Reconnecting…",
        });
      }
      return false;
    }
  }

  retry(): void {
    if (this.halted) return;
    this.clearTimer();
    this.scheduleWithin(0);
  }
}
