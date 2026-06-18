import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

// Resolve o caminho do arquivo de metadados do dungeon usado pelo servidor.
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dungeonPath = path.resolve(__dirname, "../../maps/dead_forest_dungeon.json");

let dungeon = null;

// Le o JSON do dungeon uma unica vez e usa um fallback seguro se o arquivo nao existir.
function loadDungeon() {
    if (!fs.existsSync(dungeonPath)) {
        console.warn(`[DUNGEON] Metadata nao encontrada: ${dungeonPath}`);
        return {
            id: "dead_forest_dungeon",
            rooms: [],
            objects: []
        };
    }

    return JSON.parse(fs.readFileSync(dungeonPath, "utf8"));
}

// Cacheia os dados do dungeon para nao reler o disco a cada consulta.
export function getDungeonData() {
    if (!dungeon) {
        dungeon = loadDungeon();
    }

    return dungeon;
}

// Filtra objetos do mapa por tipo, como bau, spawn ou porta.
export function getDungeonObjectsByType(type) {
    return getDungeonData().objects.filter((object) => object.type === type);
}

// Retorna apenas pontos usados para criar mobs no servidor.
export function getMobSpawnPoints() {
    return getDungeonData().objects.filter((object) => (
        object.type === "mob_spawn" ||
        object.type === "elite_spawn" ||
        object.type === "boss_spawn"
    ));
}

// Define o ponto padrao de surgimento do jogador no mundo.
export function getPlayerSpawnPoint() {
    return getDungeonObjectsByType("player_spawn")[0] ?? { x: 100, y: 200 };
}

// Permite consultar salas do dungeon por categoria.
export function getRoomsByType(type) {
    return getDungeonData().rooms.filter((room) => room.type === type);
}
