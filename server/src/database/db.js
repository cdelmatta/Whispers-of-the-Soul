import pg from "pg";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({
    path: path.resolve(__dirname, "../../.env")
});

const { Pool } = pg;

export const pool = new Pool({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    database: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    connectionTimeoutMillis: 2000,
    idleTimeoutMillis: 10000
});

export async function testDatabaseConnection() {
    try {
        const result = await pool.query("SELECT NOW()");
        console.log("[DATABASE] Conectado ao PostgreSQL:", result.rows[0].now);
    } catch (error) {
        console.error("[DATABASE] Erro ao conectar:", error.message);
    }
}
