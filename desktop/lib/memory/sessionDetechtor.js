import fs from "fs";
import path from "path";
import { openSession, closeSession } from "./sessionStore.js";
import { postSession } from "./postSession.js";
import { FILE_WATCHER_LOG, MEMORY_SESSION } from "../paths.js";

const GAP_TIMEOUT_MS  = 5 * 60 * 1000;
const CHUNK_INTERVAL_MS = 15 * 60 * 1000;
const MAX_EVENTS_PER_CHUNK = 100;
const FILE_WATCHER_DRAIN_WARN_MS = 30_000;
const FILE_WATCHER_DRAIN_POLL_MS = 500;

function sessionFilePath(sessionId) {
  return path.join(MEMORY_SESSION, `${sessionId}.json`);
}

function serializeSession(session) {
  return {
    ...session,
    dirs: Array.isArray(session.dirs) ? session.dirs : [...(session.dirs ?? [])],
    files: Array.isArray(session.files) ? session.files : [...(session.files ?? [])],
  };
}

function writeSessionFile(session, patch = {}) {
  const filePath = session.sessionFilePath ?? sessionFilePath(session.id);
  const payload = {
    version: 1,
    status: "open",
    updatedAt: Date.now(),
    ...patch,
    session: serializeSession({ ...session, sessionFilePath: filePath }),
  };
  fs.writeFileSync(filePath, JSON.stringify(payload, null, 2), "utf8");
  return filePath;
}

function readFileWatcherLog() {
  try {
    if (!fs.existsSync(FILE_WATCHER_LOG)) return [];
    const raw = fs.readFileSync(FILE_WATCHER_LOG, "utf8").trim();
    if (!raw) return [];
    const entries = JSON.parse(raw);
    return Array.isArray(entries) ? entries : [];
  } catch (err) {
    console.warn("[Session] failed to read file watcher log:", err.message);
    return [];
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForFileWatcherLogToDrain() {
  const startedAt = Date.now();
  let warned = false;
  while (true) {
    if (readFileWatcherLog().length === 0) return true;
    if (!warned && Date.now() - startedAt >= FILE_WATCHER_DRAIN_WARN_MS) {
      warned = true;
      console.warn("[Session] waiting for file watcher log to drain before closing session");
    }
    await sleep(FILE_WATCHER_DRAIN_POLL_MS);
  }
}

export class SessionDetector {
  constructor({ onSessionClose } = {}) {
    this._onSessionClose = onSessionClose;
    this._currentSession = null;
    this._gapTimer = null;
    this._chunkTimer = null;
    this._previousSession = null;
    this._closing = false;
  }

  onEvent(event) {
    if (this._closing) return;

    if (!this._currentSession) {
      this._startSession(event);
    } else {
      this._extendSession(event);
    }
    this._resetGapTimer();
  }

  _startSession(event) {
    const startedAt = event.timestamp_ms ?? event.timestamp ?? Date.now();
    const eventDir = event.cwd ?? event.dir ?? null;
    this._currentSession = {
      id: null,
      startedAt,
      events: [event],
      dirs: new Set(eventDir ? [eventDir] : []),
      files: new Set(event.path ? [event.path] : []),
      sessionFilePath: null,
    };
    this._currentSession.id = openSession(this._currentSession);
    this._currentSession.sessionFilePath = writeSessionFile(this._currentSession);
    this._startChunkTimer();
    console.log(`[Session] opened ${this._currentSession.id}`);
  }

  _extendSession(event) {
    this._currentSession.events.push(event);
    if (event.cwd)  this._currentSession.dirs.add(event.cwd);
    if (event.dir)  this._currentSession.dirs.add(event.dir);
    if (event.path) this._currentSession.files.add(event.path);
    writeSessionFile(this._currentSession);

    if (this._currentSession.events.length >= MAX_EVENTS_PER_CHUNK) {
      void this._closeSession("Max Events Reached");
    }
  }

  _resetGapTimer() {
    clearTimeout(this._gapTimer);
    this._gapTimer = setTimeout(() => {
      void this._closeSession("gap");
    }, GAP_TIMEOUT_MS);
  }

  _startChunkTimer() {
    this._chunkTimer = setInterval(() => {
      if (this._currentSession) {
        this._emitChunkBoundary();
      }
    }, CHUNK_INTERVAL_MS);
  }

  _emitChunkBoundary() {
    this._onSessionClose?.({
      type: "chunk",
      session: this._currentSession,
      sessionFilePath: this._currentSession.sessionFilePath,
      timestamp: Date.now(),
    });
  }

  async _closeSession(reason) {
    if (!this._currentSession || this._closing) return;
    this._closing = true;
    clearTimeout(this._gapTimer);

    const drained = await waitForFileWatcherLogToDrain();

    const closed = {
      ...this._currentSession,
      endedAt: Date.now(),
      reason,
      dominantDir: this._dominantDir(),
      prevSessionId: this._previousSession ?? null,
    };
    closed.sessionFilePath = writeSessionFile(closed, {
      status: "closed",
      closedAt: closed.endedAt,
      fileWatcherLogDrained: drained,
    });

    closeSession(closed);
    console.log(`[Session] closed ${closed.id} (${reason})`);

    this._onSessionClose?.({ type: "session", session: closed, sessionFilePath: closed.sessionFilePath });

    this._previousSession = this._currentSession.id;
    this._currentSession = null;
    clearInterval(this._chunkTimer);
    this._chunkTimer = null;
    this._closing = false;

    if (closed.reason !== "shutdown" && closed.events.length > 0) {
      try {
        await postSession(closed.sessionFilePath);
      } catch (err) {
        console.error("[Session] postSession failed:", err.message);
      }
    }
  }

  _dominantDir() {
    if (!this._currentSession?.dirs.size) return null;
    return [...this._currentSession.dirs][0];
  }

  async flush() {
    clearTimeout(this._gapTimer);
    if (this._currentSession) {
      await this._closeSession("shutdown");
    }
  }
}
