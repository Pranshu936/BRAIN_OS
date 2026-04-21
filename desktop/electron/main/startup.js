// src/electron/startup.js
import { app } from "electron";
import path from "path";
import os from "os";
import fs from "fs";
import { execSync } from "child_process";
import { LOG_FILE } from "../../lib/paths.js";

function getAgentLaunchTarget() {
  const ext = process.platform === "win32" ? ".exe" : "";
  if (process.env.BRAINOS_AGENT_BINARY) {
    const binaryPath = process.env.BRAINOS_AGENT_BINARY;
    return {
      path: binaryPath,
      args: ["--agent-mode"],
      env: {
        GROQ_API_KEY: process.env.GROQ_API_KEY
      }
    };
  }

  if (app.isPackaged) {
    const binaryPath = path.join(process.resourcesPath, "agent", `brainos-agent${ext}`);
    return {
      path: binaryPath,
      args: ["--agent-mode"],
      env: {
        GROQ_API_KEY: process.env.GROQ_API_KEY
      }
    };
  }

  return {
    path: process.execPath,
    args: [app.getAppPath(), "--background-startup"],
    env: {
        GROQ_API_KEY: process.env.GROQ_API_KEY
      }
  };
}

function quoteArg(arg) {
  if (!arg) return '""';
  if (!/[\s"]/u.test(arg)) return arg;
  return `"${arg.replace(/(["\\$`])/g, "\\$1")}"`;
}

export function registerStartup() {
  const startupTarget = getAgentLaunchTarget();
 
  if (process.platform === "win32") {
    _registerWindows(startupTarget);
  } else if (process.platform === "darwin") {
    _registerMac(startupTarget);
  } else {
    _registerLinux(startupTarget);
  }
}
 
function _registerWindows(startupTarget) {
  const { path: startupPath, args } = startupTarget;

  // Check if already registered with the correct path
  const settings = app.getLoginItemSettings({ path: startupPath, args });
  if (settings.openAtLogin && settings.executableWillLaunchAtLogin) {
    console.log("[BrainOS] startup already registered (Windows)");
    return;
  }

  // Electron's built-in Task Scheduler registration
  app.setLoginItemSettings({
    openAtLogin:  true,
    openAsHidden: true,
    name:         "BrainOS Agent",
    path:         startupPath,
    args,
  });

  // Also add Windows Defender exclusion so optimizers leave it alone
  try {
    execSync(
      `powershell -WindowStyle Hidden -Command "Add-MpPreference -ExclusionProcess '${startupPath}'"`,
      { stdio: "ignore" }
    );
  } catch {
    // non-fatal — user may not have permissions
  }
}
 
function _registerMac(startupTarget) {
  const { path: startupPath, args } = startupTarget;
  const plistDir  = path.join(os.homedir(), "Library", "LaunchAgents");
  const plistPath = path.join(plistDir, "com.brainos.agent.plist");
 
  // Skip if already registered with same path
  if (fs.existsSync(plistPath)) {
    try {
      const existing = fs.readFileSync(plistPath, "utf8");
      const targetSignature = [startupPath, ...args].join("\n");
      if (existing.includes(targetSignature)) return;
    } catch {}
  }
 
  fs.mkdirSync(plistDir, { recursive: true });
  const programArguments = [startupPath, ...args]
    .map((arg) => `    <string>${arg}</string>`)
    .join("\n");
 
  const plist = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN"
  "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>             <string>com.brainos.agent</string>
  <key>ProgramArguments</key>
  <array>
${programArguments}
  </array>
  <key>RunAtLoad</key>         <true/>
  <key>KeepAlive</key>         <true/>
  <key>ThrottleInterval</key>  <integer>10</integer>
  <key>StandardOutPath</key>   <string>${LOG_FILE}</string>
  <key>StandardErrorPath</key> <string>${LOG_FILE}</string>
</dict>
</plist>`;
 
  fs.writeFileSync(plistPath, plist, "utf8");
 
  try {
    // Unload first in case an old version is loaded
    execSync(`launchctl unload "${plistPath}" 2>/dev/null || true`);
    execSync(`launchctl load -w "${plistPath}"`);
  } catch (e) {
    console.warn("[BrainOS] launchctl load failed:", e.message);
  }
}
 
function _registerLinux(startupTarget) {
  const { path: startupPath, args } = startupTarget;
  const systemdDir = path.join(os.homedir(), ".config", "systemd", "user");
  const unitPath   = path.join(systemdDir, "brainos-agent.service");

  // Skip if already registered with the same agent path
  if (fs.existsSync(unitPath)) {
    try {
      const existing = fs.readFileSync(unitPath, "utf8");
      const targetSignature = [startupPath, ...args].join(" ");
      if (existing.includes(targetSignature)) {
        console.log("[BrainOS] startup already registered (Linux)");
        return;
      }
    } catch {}
  }

  fs.mkdirSync(systemdDir, { recursive: true });
  const execStart = [startupPath, ...args].map(quoteArg).join(" ");

  const unit = `[Unit]
Description=BrainOS Background Memory Agent
After=graphical-session.target
 
[Service]
Type=simple
ExecStart=${execStart}
Restart=on-failure
RestartSec=5
Environment=HOME=${os.homedir()}
StandardOutput=append:${LOG_FILE}
StandardError=append:${LOG_FILE}
 
[Install]
WantedBy=default.target
`;

  fs.writeFileSync(unitPath, unit, "utf8");

  try {
    execSync("systemctl --user daemon-reload",             { stdio: "ignore" });
    execSync("systemctl --user enable brainos-agent",      { stdio: "ignore" });
    execSync("systemctl --user start brainos-agent",       { stdio: "ignore" });
  } catch (e) {
    console.warn("[BrainOS] systemctl setup failed:", e.message);
  }
}
