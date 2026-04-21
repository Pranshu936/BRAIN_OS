import { openSession, closeSession } from "./sessionStore.js";
import { SESSION_EVENTS_JSON } from "../paths.js";
import fs from "fs";
import path from "path";
import { postSession } from "./postSession.js";

const GAP_TIMEOUT_MS  = 5 * 60 * 1000;   // 5 min silence = session over
const CHUNK_INTERVAL_MS = 15 * 60 * 1000; // chunk every 15 min
const MAX_EVENTS_PER_CHUNK = 100;

export class SessionDetector {
  constructor({ onSessionClose }) {
    this._onSessionClose = onSessionClose; // callback → triggers ML worker
    this._currentSession = null;
    this._gapTimer = null;
    this._chunkTimer = null;
    this._previousSession = null;
  }

  // Called by both file watcher and command watcher on every event
  onEvent(event) {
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
      id:        null,
      startedAt,
      events:    [event],
      dirs:      new Set(eventDir ? [eventDir] : []),
      files:     new Set(event.path ? [event.path] : []),
    };
    this._currentSession.id = openSession(this._currentSession);
    this._startChunkTimer();
    console.log(`[Session] opened ${this._currentSession.id}`);
  }

  _extendSession(event) {
    this._currentSession.events.push(event);
    if (event.cwd)  this._currentSession.dirs.add(event.cwd);
    if (event.dir)  this._currentSession.dirs.add(event.dir);
    if (event.path) this._currentSession.files.add(event.path);
    if(this._currentSession.events.length >= MAX_EVENTS_PER_CHUNK) {
      this._closeSession("Max Events Reached");
    }
  }

  _resetGapTimer() {
    clearTimeout(this._gapTimer);
    this._gapTimer = setTimeout(() => this._closeSession("gap"), GAP_TIMEOUT_MS);
  }

  _startChunkTimer() {
    this._chunkTimer = setInterval(() => {
      if (this._currentSession) {
        this._emitChunkBoundary();
      }
    }, CHUNK_INTERVAL_MS);
  }

  _emitChunkBoundary() {
    // signal ML worker to embed what we have so far, without closing the session
    this._onSessionClose?.({
      type:      "chunk",
      session:   this._currentSession,
      timestamp: Date.now(),
    });
  }

  _closeSession(reason) {
    if (!this._currentSession) return;

    const closed = {
      ...this._currentSession,
      endedAt: Date.now(),
      reason,
      dominantDir: this._dominantDir(),
      prevSessionId: this._previousSession ?? null,
    };

    closeSession(closed); // write ended_at to sessions table
    this._appendSessionEventsToJson(closed.events, closed.id);
    console.log(`[Session] closed ${closed.id} (${reason})`);

    this._onSessionClose?.({ type: "session", session: closed });

    this._previousSession = this._currentSession.id;
    this._currentSession = null;
    clearInterval(this._chunkTimer);
    this._chunkTimer = null;

    if(closed.reason !== "shutdown" && closed.events.length > 0) {
      postSession(closed);
    }
  }

  _dominantDir() {
    if (!this._currentSession?.dirs.size) return null;
    return [...this._currentSession.dirs][0];
  }

  _appendSessionEventsToJson(events, sessionId) {
    try {
      const jsonDir = path.dirname(SESSION_EVENTS_JSON);
      fs.mkdirSync(jsonDir, { recursive: true });

      let sessionEvents = [];
      if (fs.existsSync(SESSION_EVENTS_JSON)) {
        const raw = fs.readFileSync(SESSION_EVENTS_JSON, "utf8").trim();
        sessionEvents = raw ? JSON.parse(raw) : [];
        if (!Array.isArray(sessionEvents)) {
          throw new Error(`${SESSION_EVENTS_JSON} must contain a JSON array`);
        }
      }

      sessionEvents.push(events);
      fs.writeFileSync(SESSION_EVENTS_JSON, JSON.stringify(sessionEvents, null, 2));
    } catch (err) {
      console.error(`[Session] failed to append events for ${sessionId}:`, err);
    }
  }

  // Call from agent shutdown handler
  flush() {
    clearTimeout(this._gapTimer);
    if (this._currentSession) {
      this._closeSession("shutdown");
    }
  }
}
