import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dungeonPath = path.resolve(__dirname, "../../maps/dead_forest_dungeon.json");

let dungeon = null;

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

export function getDungeonData() {
    if (!dungeon) {
        dungeon = loadDungeon();
    }

    return dungeon;
}

export function getDungeonObjectsByType(type) {
    return getDungeonData().objects.filter((object) => object.type === type);
}

export function getMobSpawnPoints() {
    return getDungeonData().objects.filter((object) => (
        object.type === "mob_spawn" ||
        object.type === "elite_spawn" ||
        object.type === "boss_spawn"
    ));
}

export function getPlayerSpawnPoint() {
    return getDungeonObjectsByType("player_spawn")[0] ?? { x: 100, y: 200 };
}

export function getRoomsByType(type) {
    return getDungeonData().rooms.filter((room) => room.type === type);
}
