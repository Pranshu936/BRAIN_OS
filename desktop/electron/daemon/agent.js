process.env.NODE_OPTIONS = "--max-old-space-size=128";

if (global.gc) {
  setInterval(() => global.gc(), 30_000);
}

import { startCommandWatcher } from "../../lib/terminal/commandWatcher.js";
import { replayMissedEvents } from "../../lib/terminal/commandWatcher.js";
import { getLastProcessedTimestamp } from "../../lib/terminal/commandWatcher.js";
import { startLogRotationService, stopLogRotationService } from "../../lib/terminal/logRotation.js";
import { getLastSeenTimestamp, saveLastSeenTimestamp } from "../../lib/terminal/lastSeen.js";
import { startGlobalWatcher, stopGlobalWatcher } from "../../lib/file_event/watcher.js";
import fs from "fs";
import path from "path";
import { PID_FILE, READY_FILE } from "../../lib/paths.js";
import { SessionDetector } from "../../lib/memory/sessionDetechtor.js";
import { startBrowserServer } from "../../lib/browser/server.js";
import { postSession } from "../../lib/memory/postSession.js";
import { closeOpenSession, fixUnSummarized } from "../../lib/database_refresh.js";
import { startRenderPing } from "../../scripts/renderPing.js";

// ── track everything we start so shutdown can stop it cleanly ──
const state = {
  commandWatcher: null,
  browserServer: null,
  isShuttingDown: false,
  sessionDetector: null,
  renderPing: null,
};

// ── write PID so main app and OS startup can find this process ──
function writePid() {
  fs.mkdirSync(path.dirname(PID_FILE), { recursive: true });
  fs.writeFileSync(PID_FILE, String(process.pid));
}

function clearPid() {
  try { fs.unlinkSync(PID_FILE); } catch {}
  try { fs.unlinkSync(READY_FILE); } catch {}
}

function markReady() {
  fs.writeFileSync(READY_FILE, JSON.stringify({
    pid: process.pid,
    startedAt: Date.now(),
    monitors: {
      terminal: true,
      file: true,
      browser: true,
    },
  }));
}

// ── graceful shutdown — called on any termination signal ──
async function shutdown(signal) {
  if (state.isShuttingDown) return;
  state.isShuttingDown = true;

  console.log(`[BrainOS Agent] shutting down (${signal})`);

  // stop all monitors in parallel
  await Promise.allSettled([
    state.sessionDetector?.flush(),
    state.browserServer?.stop(),
    state.commandWatcher?.stop(),
    state.renderPing?.stop(),
    stopLogRotationService(),
    stopGlobalWatcher(),
    saveLastSeenTimestamp(getLastProcessedTimestamp()),
  ]);

  clearPid();
  process.exit(0);
}

async function startAgent() {
  writePid();

  // register shutdown handlers FIRST — before anything can fail
  process.on("SIGINT",  () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGHUP",  () => shutdown("SIGHUP"));
  // Windows
  process.on("message", (msg) => { if (msg === "shutdown") shutdown("IPC"); });

  try {

    // Close any open sessions
    const changes = await closeOpenSession();
    if (changes > 0) {
      console.log(`[BrainOS Agent] closed ${changes} open sessions`);
    }

    // Session Detector
    const sessionDetector = new SessionDetector({
      onSessionClose: (event) => {
        if (event.type === "session") {
          console.log(`[BrainOS Agent] session closed: ${event.session.id}`);
          postSession(event.session).catch((err) =>
            console.error("[BrainOS Agent] postSession error:", err)
          );
        }
      },
    });
    state.sessionDetector = sessionDetector;

    // Terminal Watcher
    // replay any events we missed while the agent was offline
    const lastSeen = await getLastSeenTimestamp();
    await replayMissedEvents({
      lastSeen,
      onEvent: (event) => {
        sessionDetector.onEvent(event);
      },
    });

    const commandWatcher = startCommandWatcher({
      onEvent: (event) => {
        sessionDetector.onEvent(event);
      },
    });
    state.commandWatcher = commandWatcher;
    startLogRotationService();
    
    // File watcher
    await startGlobalWatcher({
      onEvent: (event) => {
        sessionDetector.onEvent(event);
      },
    });

    // Browser event server
    state.browserServer = await startBrowserServer({
      onEvent: (event) => {
        sessionDetector.onEvent(event);
      },
    });

    // signal to the OS and main app that we are fully ready
    markReady();
    console.log(`[BrainOS Agent] ready (pid ${process.pid})`);

    // Keep Render backend awake
    state.renderPing = startRenderPing();

    // Fix any unsummarized sessions
    setTimeout(async () => {
      const count = await fixUnSummarized(postSession);
      if (count > 0) {
        console.log(`[BrainOS Agent] fixed ${count} unsummarized sessions`);
      }
    }, 2 * 60000);

    // keep process alive — nothing else does this
    setInterval(() => {}, 1 << 30);

  } catch (err) {
    console.error("[BrainOS Agent] startup failed:", err);
    clearPid();
    process.exit(1);
  }
}

startAgent();
