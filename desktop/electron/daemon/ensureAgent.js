import { app } from "electron";
import { READY_FILE, PID_FILE, LOG_FILE, ensureBrainOsDir } from "../../lib/paths.js";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { spawn } from "child_process";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const desktopDir = path.resolve(__dirname, "..", "..");
const repoRoot = path.resolve(desktopDir, "..");
let shuttingDown = false;

function getAgentLaunchTarget() {
  const ext = process.platform === "win32" ? ".exe" : "";
  if (process.env.BRAINOS_AGENT_BINARY) {
    const binaryPath = path.resolve(process.env.BRAINOS_AGENT_BINARY);
    const isJs = binaryPath.endsWith(".js");
    return {
      entryPath: binaryPath,
      spawnCommand: isJs ? "node" : binaryPath,
      spawnArgs: isJs ? [binaryPath, "--agent-mode"] : ["--agent-mode"],
      cwd: path.dirname(binaryPath),
    };
  }

  if (app.isPackaged) {
    const binaryPath = path.join(process.resourcesPath, "agent", `brainos-agent${ext}`);
    return {
      entryPath: binaryPath,
      spawnCommand: binaryPath,
      spawnArgs: ["--agent-mode"],
      cwd: path.dirname(binaryPath),
    };
  }

  const agentPath = path.join(repoRoot, "daemon", "agent.js");
  return {
    entryPath: agentPath,
    spawnCommand: "node",
    spawnArgs: [agentPath, "--agent-mode"],
    cwd: path.dirname(agentPath),
  };
}


export function readReadyFile() {
  try {
    return JSON.parse(fs.readFileSync(READY_FILE, "utf8"));
  } catch {
    return null;
  }
}
 
function readPidFile() {
  try {
    return parseInt(fs.readFileSync(PID_FILE, "utf8").trim(), 10);
  } catch {
    return null;
  }
}

export function isPidAlive(pid) {
  if (!pid || isNaN(pid)) return false;
  try {
    process.kill(pid, 0); // signal 0 = existence check only
    return true;
  } catch {
    return false;
  }
}

 
function killPid(pid) {
  if (!isPidAlive(pid)) return;
  try {
    process.kill(pid, "SIGTERM");
  } catch {}
}

function shutdownAgent(reason = "unknown") {
  if (shuttingDown) return;
  shuttingDown = true;

  console.log(`[BrainOS] shutdown initiated (${reason})`);

  try {
    const ready = readReadyFile();
    const pid = ready?.pid ?? readPidFile();

    if (pid && isPidAlive(pid)) {
      console.log(`[BrainOS] sending SIGTERM to agent (pid ${pid})`);
      try {
        process.kill(pid, "SIGTERM");
      } catch {}
    }

    // optional cleanup (do NOT rely heavily on this)
    try { fs.unlinkSync(PID_FILE); } catch {}
    try { fs.unlinkSync(READY_FILE); } catch {}

  } catch (err) {
    console.error("[BrainOS] shutdown error:", err);
  }
}

function launchAgent() {
  ensureBrainOsDir();
 
  const target = getAgentLaunchTarget();
  if (!fs.existsSync(target.entryPath)) {
    throw new Error(`Agent entry not found: ${target.entryPath}`);
  }
  const logStream = fs.openSync(LOG_FILE, "a");

  const child = spawn(target.spawnCommand, target.spawnArgs, {
    cwd: target.cwd,
    detached: true,
    stdio: ["ignore", logStream, logStream],
    windowsHide: true
  });
 
  child.unref(); // don't keep Electron alive waiting for agent
  console.log(`[BrainOS] agent launched (pid ${child.pid}) via ${target.entryPath}`);
  return child.pid;
}

async function waitForReadyFile(maxMs = 15000) {
  const deadline = Date.now() + maxMs;
  while (Date.now() < deadline) {
    const ready = readReadyFile();
    if (ready?.pid && isPidAlive(ready.pid)) return ready;
    await new Promise(r => setTimeout(r, 300));
  }
  return null;
}

export async function ensureAgentRunning() {
  ensureBrainOsDir();

  process.on("SIGINT", () => shutdownAgent("SIGINT"));
  process.on("SIGTERM", () => shutdownAgent("SIGTERM"));
  process.on("SIGHUP", () => shutdownAgent("SIGHUP"));
 
  // ── Fast path: ready file exists and process is alive ──
  const ready = readReadyFile();
  if (ready?.pid && isPidAlive(ready.pid)) {
    console.log(`[BrainOS] agent already running (pid ${ready.pid})`);
    return { status: "running", pid: ready.pid };
  }
 
  // ── Stale state: kill leftover pid if any, then relaunch ──
  const stalePid = readPidFile();
  if (stalePid) {
    console.warn(`[BrainOS] stale agent pid ${stalePid}, cleaning up`);
    killPid(stalePid);
    try { fs.unlinkSync(PID_FILE); }   catch {}
    try { fs.unlinkSync(READY_FILE); } catch {}
    // give OS a moment to release the pid
    await new Promise(r => setTimeout(r, 500));
  }
 
  // ── Launch fresh ──
  launchAgent();
 
  // ── Wait for ready signal (agent writes .ready when all monitors are up) ──
  const newReady = await waitForReadyFile(15000);
  if (!newReady) {
    console.error("[BrainOS] agent did not become ready within 15s");
    return { status: "failed" };
  }
 
  console.log(`[BrainOS] agent ready (pid ${newReady.pid})`);
  return { status: "started", pid: newReady.pid };
}
