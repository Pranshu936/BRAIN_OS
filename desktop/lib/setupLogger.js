import fs from "fs";
import os from "os";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function setupLogger() {

    const home = os.homedir();
    const brainosDir = path.join(home, ".brainos");

    if (!fs.existsSync(brainosDir)) {
        fs.mkdirSync(brainosDir, { recursive: true });
    }

    let binary;
    const arch = process.arch === "arm64" ? "arm64" : "x64";

    if (process.platform === "darwin") {
        binary = `logger-darwin-${arch}`;
    } else if (process.platform === "linux") {
        binary = `logger-linux-${arch}`;
    } else {
        binary = "logger-windows-x64.exe";
    }

    const src = path.join(__dirname, "..", "bin", binary);

    if (!fs.existsSync(src)) {
        console.warn(`[BrainOS] Logger binary not found at ${src}, skipping setup.`);
        return;
    }

    // On Windows keep the .exe extension so the shell hook can find it
    const destName = process.platform === "win32" ? "logger.exe" : "logger";
    const dest = path.join(brainosDir, destName);

    fs.copyFileSync(src, dest);

    // chmod is a no-op on Windows but doesn't hurt
    if (process.platform !== "win32") {
        fs.chmodSync(dest, "755");
    }

    console.log(`[BrainOS] Logger binary installed to ${dest}`);
}