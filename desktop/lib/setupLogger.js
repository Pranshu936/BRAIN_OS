import fs from "fs";
import os from "os";
import path from "path";
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function setupLogger() {

    const home = os.homedir();
    const brainosDir = path.join(home, ".brainos");

    if (!fs.existsSync(brainosDir)) {
        fs.mkdirSync(brainosDir, { recursive: true });
    }

    let binary;

    if (process.platform === "darwin") {
        binary = "logger-macos";
    } else if (process.platform === "linux") {
        binary = "logger-linux";
    } else {
        binary = "logger-win.exe";
    }

    const src = path.join(__dirname, "../bin", binary);

    if (!fs.existsSync(src)) {
        console.warn(`[BrainOS] Logger binary not found at ${src}, skipping setup.`);
        return;
    }

    // On Windows keep the .exe extension so the shell hook can find it
    const destName = process.platform === "win32" ? "logger-win.exe" : "logger";
    const dest = path.join(brainosDir, destName);

    fs.copyFileSync(src, dest);

    // chmod is a no-op on Windows but doesn't hurt
    if (process.platform !== "win32") {
        fs.chmodSync(dest, "755");
    }

    console.log(`[BrainOS] Logger binary installed to ${dest}`);
}