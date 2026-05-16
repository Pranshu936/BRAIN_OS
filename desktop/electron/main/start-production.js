import { spawn } from "child_process";
import path from "path";
import { app } from "electron";
import getPort from "get-port";
import fs from "fs";

import { setRuntimePort } from "../runtime.js";
import { READY_FILE } from "../../lib/paths.js";

let nextProcess;

export async function startNextServer() {
    const port = await getPort();

    setRuntimePort(port);

    fs.writeFileSync(READY_FILE, String(port));

    const nextPath = path.join(
        process.resourcesPath,
        "app.asar.unpacked",
        ".next",
        "standalone",
        "server.js"
    )

    nextProcess = spawn(process.execPath, [nextPath], {
        env: {
            ...process.env,
            ELECTRON_RUN_AS_NODE: "1",
            PORT: String(port),
            HOSTNAME: "127.0.0.1",
            NODE_ENV: "production",
            NODE_PATH: path.join(process.resourcesPath, "app.asar", "node_modules"),
        },
        // Use "pipe" instead of "inherit" — "inherit" causes a CMD window to
        // flash open/close on Windows in packaged (windowless) Electron builds.
        stdio: "pipe",
        windowsHide: true,
    });

    // Forward Next.js stdout/stderr to Electron's console for debugging.
    nextProcess.stdout?.on("data", (d) => {
        try {
            process.stdout.write(d);
        } catch (e) {}
    });
    nextProcess.stderr?.on("data", (d) => {
        try {
            process.stderr.write(d);
        } catch (e) {}
    });

    return port;
}

export function stopNextServer() {
    try {
        if (nextProcess && !nextProcess.killed) {
            nextProcess.kill();
        }
    } catch (err) {
        console.warn("[BrainOS] failed to stop Next server:", err);
    }
}