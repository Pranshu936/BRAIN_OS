// lib/db.ts
import { Pool } from "pg";

export const pool = new Pool({
    host: "localhost",
    port: 5433,
    user: "brainos",
    database: "brainos"
});