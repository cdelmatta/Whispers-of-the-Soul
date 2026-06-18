import pg from "pg";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

// Resolve o caminho absoluto do arquivo atual para localizar o .env mesmo usando ES modules.
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Carrega as variaveis de ambiente usadas na conexao com o PostgreSQL.
dotenv.config({
    path: path.resolve(__dirname, "../../.env")
});

const { Pool } = pg;

// Pool compartilha conexoes reutilizaveis com o banco e evita abrir uma conexao nova a cada query.
export const pool = new Pool({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    database: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    connectionTimeoutMillis: 2000,
    idleTimeoutMillis: 10000
});

// Faz uma consulta simples para validar se o banco esta acessivel quando o servidor sobe.
export async function testDatabaseConnection() {
    try {
        const result = await pool.query("SELECT NOW()");
        console.log("[DATABASE] Conectado ao PostgreSQL:", result.rows[0].now);
    } catch (error) {
        console.error("[DATABASE] Erro ao conectar:", error.message);
    }
}
