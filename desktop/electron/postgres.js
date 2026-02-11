import { app } from "electron";
import path from "path";
import fs from "fs";
import { execFile } from "child_process";
import { Client } from "pg";
import net from "net";

let pgProcessStarted = false;

// Paths
const POSTGRES_PORT = process.env.POSTGRES_PORT;
const appDataDir = app.getPath("appData");
const brainOSDir = path.join(appDataDir, "BrainOS");
const pgDataDir = path.join(brainOSDir, "pgdata");
const logFile = path.join(brainOSDir, "postgres.log");

// PostgreSQL binaries
const pgRoot = path.join(process.cwd(), "resources", "postgres");

const pgBinDir = path.join(pgRoot, "bin");
console.log(pgBinDir)
const initdbPath = path.join(pgBinDir, "initdb.exe");
const pgCtlPath = path.join(pgBinDir, "pg_ctl.exe");

// Ensure directories exist
export function ensureDirectories() {
    if (!fs.existsSync(brainOSDir)) {
        fs.mkdirSync(brainOSDir, { recursive: true });
    }
}

// Initialize PostgreSQL (first run only)
export function initPostgres() {
    return new Promise((resolve, reject) => {
        if (fs.existsSync(path.join(pgDataDir, "PG_VERSION"))) {
            console.log("PostgreSQL already initialized");
            return resolve();
        }

        console.log("Initializing PostgreSQL...");

        execFile(
            initdbPath,
            [
                "-D",
                pgDataDir,
                "-U",
                "brainos",
                "--encoding=UTF8",
                "--auth=trust"
            ],
            { windowsHide: false },
            (err, stdout, stderr) => {
                if (err) {
                    console.error("initdb failed");
                    console.error("stdout:", stdout);
                    console.error("stderr:", stderr);
                    return reject(err);
                }
                resolve();
            }
        );
    });
}


function isPortOpen(port) {
    return new Promise((resolve) => {
        const socket = new net.Socket();

        socket.setTimeout(1000);

        socket.on("connect", () => {
            socket.destroy();
            resolve(true);
        });

        socket.on("error", () => resolve(false));
        socket.on("timeout", () => resolve(false));

        socket.connect(port, "127.0.0.1");
    });
}


export async function startPostgres() {
    console.log("Checking PostgreSQL state...");

    // 1️⃣ If port already open → assume running
    if (await isPortOpen(POSTGRES_PORT)) {
        console.log("PostgreSQL port already active.");
        pgProcessStarted = false; // We didn't start it
        return;
    }

    const pidFile = path.join(pgDataDir, "postmaster.pid");

    if (fs.existsSync(pidFile)) {
        console.log("Removing stale postmaster.pid");
        try {
            fs.unlinkSync(pidFile);
        } catch { }
    }

    console.log("Starting PostgreSQL...");

    return new Promise((resolve, reject) => {
        const child = execFile(
            pgCtlPath,
            [
                "start",
                "-D",
                pgDataDir,
                "-l",
                logFile,
                "-o",
                `-p ${POSTGRES_PORT}`
            ]
        );

        // Do NOT wait for callback
        // Instead poll for port availability

        const maxAttempts = 20;
        let attempts = 0;

        const interval = setInterval(async () => {
            attempts++;

            if (await isPortOpen(POSTGRES_PORT)) {
                clearInterval(interval);
                console.log("PostgreSQL started successfully.");
                pgProcessStarted = true;
                resolve();
            }

            if (attempts >= maxAttempts) {
                clearInterval(interval);
                reject(new Error("PostgreSQL failed to start."));
            }
        }, 500);
    });
}

// Stop PostgreSQL
export function stopPostgres() {
    if (!pgProcessStarted) return;

    execFile(
        pgCtlPath,
        ["stop", "-D", pgDataDir, "-m", "fast"],
        { windowsHide: false },
        () => console.log("PostgreSQL stopped")
    );
}

export async function setupDatabase() {
    try {
        const adminClient = new Client({
            host: "localhost",
            port: 5433,
            user: "brainos",
            database: "postgres"
        });

        await adminClient.connect();
        console.log("Connected to PostgreSQL");

        await adminClient.query(`
            CREATE DATABASE brainos
        `).catch((err) => {
            if (err.code !== '42P04') {  // Database already exists
                console.warn("Database creation warning:", err.message);
            } else {
                console.log("Database 'brainos' already exists");
            }
        });

        await adminClient.end();

        const client = new Client({
            host: "localhost",
            port: 5433,
            user: "brainos",
            database: "brainos"
        });

        await client.connect();
        console.log("Connected to brainos database");

        // Try to create vector extension, but don't fail if it's not available
        await client.query(`CREATE EXTENSION IF NOT EXISTS vector`).catch((err) => {
            console.warn("Vector extension not available:", err.message);
            console.warn("Continuing without vector support. Embedding features will be disabled.");
        });

        // Create table without vector if extension isn't available
        await client.query(`
            CREATE TABLE IF NOT EXISTS notes (
                id SERIAL PRIMARY KEY,
                file_name TEXT,
                summary TEXT,
                path TEXT,
                created_at TIMESTAMP DEFAULT now()
            )
        `).catch((err) => {
            console.warn("Table creation warning:", err.message);
        });

        // Try to add embedding column if vector extension is available
        await client.query(`
            ALTER TABLE notes ADD COLUMN IF NOT EXISTS embedding VECTOR(1536)
        `).catch(async (err) => {
            console.warn("Could not add embedding column as VECTOR (vector extension may not be available):", err.message);
            // Fallback: Add as TEXT to at least store the data
            console.log("Falling back to TEXT type for embedding column...");
            await client.query(`
                ALTER TABLE notes ADD COLUMN IF NOT EXISTS embedding TEXT
            `).catch((e) => console.warn("Could not add embedding column even as TEXT:", e.message));
        });

        console.log("Database setup complete");
        await client.end();
    } catch (err) {
        console.error("Database setup error:", err);
        throw err;
    }
}