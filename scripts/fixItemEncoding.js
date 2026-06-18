import { pool } from "../server/src/database/db.js";

const updates = [
    [3, "Poção Pequena de Vida", "Restaura uma pequena quantidade de HP."],
    [4, "Fragmento de Alma", "Um pequeno fragmento frio, carregado de memórias antigas."],
    [5, "Madeira Seca", "Madeira retirada de árvores mortas da floresta."]
];

for (const [id, name, description] of updates) {
    await pool.query(
        "UPDATE items SET name = $1, description = $2 WHERE id = $3",
        [name, description, id]
    );
}

const result = await pool.query("SELECT id, name, description FROM items ORDER BY id");

console.log(JSON.stringify(result.rows, null, 2));

await pool.end();
