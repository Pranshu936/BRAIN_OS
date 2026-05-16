import fs from "fs";
import path from "path";
import { ShellHooks, MARKER } from "./shellHooks.js";
import { EVENTS_LOG, ensureBrainOsDir } from "../paths.js";

function appendHook(filePath, hookContent, create = true) {
    if (!fs.existsSync(filePath)) {
        if (!create) return false;
        fs.mkdirSync(path.dirname(filePath), { recursive: true });
        fs.writeFileSync(filePath, hookContent, "utf8");
        return true;
    }

    const content = fs.readFileSync(filePath, "utf8");
    if (content.includes(MARKER)) {
        if (content.includes(hookContent.trim())) {
            return false; // Already up-to-date
        }

        const markerIdx = content.indexOf(`# ${MARKER}`);
        const before = markerIdx > 0 ? content.slice(0, markerIdx).trimEnd() : "";
        const updated = (before ? before + "\n" : "") + hookContent;
        fs.writeFileSync(filePath, updated, "utf8");
        return true;
    }

    fs.appendFileSync(filePath, hookContent, "utf8");
    return true;
}

export async function installHook() {
    ensureBrainOsDir();
    try {
        if (!fs.existsSync(EVENTS_LOG)) {
            fs.mkdirSync(path.dirname(EVENTS_LOG), { recursive: true });
            fs.writeFileSync(EVENTS_LOG, "", "utf8");
        }
    } catch (err) {
        // events.log may be momentarily locked by a PowerShell Add-Content call.
        // This is non-fatal — the watcher will recreate the file on first use.
        console.warn("[BrainOS] Could not initialize events.log (may be locked):", err.message);
    }

    const { platform } = process;
    const hooksToInstall = [];

    if (platform === "win32") {
        hooksToInstall.push(ShellHooks.powershell);
    } else {
        hooksToInstall.push(ShellHooks.bash, ShellHooks.zsh, ShellHooks.fish);
    }

    for (const hookDef of hooksToInstall) {
        let profiles = typeof hookDef.getProfiles === "function" 
            ? hookDef.getProfiles() 
            : hookDef.profiles;
            
        if (profiles instanceof Promise) {
            profiles = await profiles;
        }

        const snippet = hookDef.snippet();
        for (const profile of profiles) {
            appendHook(profile, snippet);
        }
    }

    if (platform === "win32") {
        try {
            const { execSync } = await import("child_process");
            execSync(
                `powershell -NoProfile -Command "if ((Get-ExecutionPolicy -Scope CurrentUser) -in @('Undefined', 'Restricted')) { Set-ExecutionPolicy -Scope CurrentUser RemoteSigned -Force }"`,
                { timeout: 8000, windowsHide: true }
            );
        } catch {
            // Execution policy setting failed
        }
    }
}
