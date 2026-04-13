import fs from "fs";
import readline from "readline";

import { EVENTS_LOG } from "./paths.js";

// How many bytes we have already consumed from the log file.
let _cursor = 0;

// Reference to the fs.watch watcher so we can stop it on app quit.
let _watcher = null;

/**
 * Parse a single raw log line into a structured event object.
 *
 * Line format written by every shell hook:
 *   TIMESTAMP_MS|EXIT_CODE|CWD|COMMAND
 *
 * The COMMAND field may itself contain pipe characters (e.g. `ls | grep foo`).
 * We split on the first three `|` only, so the rest is treated as the command.
 */
function parseLine(line) {
    line = line.trim();
    if (!line) return null;

    // Split on first 3 pipes only
    const parts = line.split("|");
    if (parts.length < 4) return null;

    const [ts, exitCode, cwd, ...cmdParts] = parts;

    const timestamp = Number(ts);
    if (!Number.isFinite(timestamp) || timestamp <= 0) return null;

    return {
        timestamp,
        exitCode: exitCode.trim(),
        cwd: cwd.trim(),
        command: cmdParts.join("|").trim(),
    };
}

/**
 * Read every new line that was appended to the log file since we last checked.
 * Fires onEvent for each valid parsed line.
 */
function drainNewLines(onEvent) {
    let stat;
    try {
        stat = fs.statSync(EVENTS_LOG);
    } catch {
        return; // file not yet created
    }

    if (stat.size <= _cursor) {
        // File was truncated / rotated — reset cursor
        if (stat.size < _cursor) _cursor = 0;
        return;
    }

    const stream = fs.createReadStream(EVENTS_LOG, {
        start: _cursor,
        end: stat.size - 1,
        encoding: "utf8",
    });

    _cursor = stat.size;

    const rl = readline.createInterface({ input: stream, crlfDelay: Infinity });
    rl.on("line", (line) => {
        const event = parseLine(line);
        if (event) {
            try {
                onEvent(event);
            } catch (err) {
                console.error("[BrainOS] onEvent callback threw:", err.message);
            }
        }
    });
}

/**
 * Drain events that were written while the app was closed.
 * Call once at startup before starting the watcher.
 *
 * @param {(event: object) => void} onEvent
 * @param {number} [sinceMs]  Only replay events newer than this epoch-ms.
 *                            Pass 0 / omit to replay everything.
 */
export function replayMissedEvents(onEvent, sinceMs = 0) {
    return new Promise((resolve) => {
        if (!fs.existsSync(EVENTS_LOG)) {
            resolve();
            return;
        }

        const stream = fs.createReadStream(EVENTS_LOG, { encoding: "utf8" });
        const rl = readline.createInterface({ input: stream, crlfDelay: Infinity });

        rl.on("line", (line) => {
            const event = parseLine(line);
            if (!event) return;
            if (sinceMs && event.timestamp <= sinceMs) return;
            try {
                onEvent(event);
            } catch (err) {
                console.error("[BrainOS] replayMissedEvents callback threw:", err.message);
            }
        });

        rl.on("close", () => {
            // After replay, set the cursor to the end of the file so the live
            // watcher only picks up genuinely new lines.
            try {
                _cursor = fs.statSync(EVENTS_LOG).size;
            } catch {
                _cursor = 0;
            }
            resolve();
        });
    });
}

/**
 * Start watching the events log for new terminal commands.
 *
 * @param {(event: object) => void} onEvent   Called for every new command.
 * @returns {{ stop: () => void }}             Call stop() when the app quits.
 */
export function startCommandWatcher(onEvent) {
    // Ensure the log file exists so fs.watch doesn't throw
    if (!fs.existsSync(EVENTS_LOG)) {
        fs.mkdirSync(path.dirname(EVENTS_LOG), { recursive: true });
        fs.writeFileSync(EVENTS_LOG, "", "utf8");
    }

    // Set cursor to end so we only process lines written after this call
    // (replayMissedEvents should have been called before this)
    try {
        _cursor = fs.statSync(EVENTS_LOG).size;
    } catch {
        _cursor = 0;
    }

    // fs.watch is very cheap — it uses inotify / kqueue / ReadDirectoryChangesW
    // under the hood. No polling interval, no CPU usage when idle.
    _watcher = fs.watch(EVENTS_LOG, { persistent: false }, (eventType) => {
        if (eventType === "change") {
            drainNewLines(onEvent);
        }
    });

    _watcher.on("error", (err) => {
        console.error("[BrainOS] fs.watch error:", err.message);
        // Attempt to re-attach after a short delay
        setTimeout(() => {
            stop();
            startCommandWatcher(onEvent);
        }, 2000);
    });

    console.log("[BrainOS] Command watcher started →", EVENTS_LOG);

    return { stop };
}

function stop() {
    if (_watcher) {
        _watcher.close();
        _watcher = null;
        console.log("[BrainOS] Command watcher stopped.");
    }
}

/**
 * Rotate the log file: archive the current log with a timestamp suffix
 * and start fresh. Call this periodically (e.g. once a day) to prevent
 * unbounded growth.
 */
export function rotateLog() {
    if (!fs.existsSync(EVENTS_LOG)) return;

    const stat = fs.statSync(EVENTS_LOG);
    if (stat.size === 0) return;

    const ts = new Date().toISOString().replace(/[:.]/g, "-");
    const archive = path.join(path.dirname(EVENTS_LOG), `events-${ts}.log`);
    fs.renameSync(EVENTS_LOG, archive);
    fs.writeFileSync(EVENTS_LOG, "", "utf8");
    _cursor = 0;

    console.log(`[BrainOS] Log rotated to ${archive}`);
}