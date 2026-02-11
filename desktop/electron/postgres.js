import { app } from "electron";
import path from "path";
import fs from "fs";
import { execFile } from "child_process";
import { Client } from "pg";

let pgProcessStarted = false;

// Paths
const POSTGRES_PORT = "5433";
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

// Check if PostgreSQL is already running
async function isPostgresRunning() {
    const testClient = new Client({
        host: "localhost",
        port: POSTGRES_PORT,
        user: "brainos",
        database: "postgres",
        connectionTimeoutMillis: 2000
    });

    try {
        await testClient.connect();
        await testClient.end();
        return true;
    } catch (err) {
        return false;
    }
}

// Start PostgreSQL
export async function startPostgres() {
    console.log("Checking if PostgreSQL is already running...");
    if (await isPostgresRunning()) {
        console.log("PostgreSQL is already running!");
        pgProcessStarted = true; // Added this line to maintain original logic for pgProcessStarted
        return;
    }

    return new Promise((resolve, reject) => {
        console.log("Starting PostgreSQL...");

        // Start postgres process (without -w, we will poll manually)
        execFile(
            pgCtlPath,
            [
                "start",
                "-D",
                pgDataDir,
                "-l",
                logFile,
                "-o",
                `-p ${POSTGRES_PORT}`
            ],
            async (err, stdout, stderr) => {
                if (err) {
                    console.error("Postgres start command error (might be just a warning):", err);
                    console.error("stderr:", stderr);
                    // Don't reject immediately, check if it actually started
                }

                // Poll for readiness
                console.log("Waiting for PostgreSQL to be ready...");
                const maxAttempts = 20;
                for (let i = 0; i < maxAttempts; i++) {
                    if (await isPostgresRunning()) {
                        console.log("PostgreSQL started successfully");
                        pgProcessStarted = true; // Added this line to maintain original logic for pgProcessStarted
                        resolve();
                        return;
                    }
                    await new Promise(r => setTimeout(r, 500));
                }

                console.error("Postgres failed to start within timeout");
                reject(new Error("Postgres failed to start within timeout"));
            }
        );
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