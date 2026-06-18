const fs = require("fs");
const path = require("path");

const rootDir = path.resolve(__dirname, "..");
const mapsDir = path.join(rootDir, "client/src/assets/maps");
const serverMapsDir = path.join(rootDir, "server/maps");

const chunkColumns = 8;
const chunkRows = 8;
const chunkSize = 16;
const tileSize = 32;
const worldWidth = chunkColumns * chunkSize;
const worldHeight = chunkRows * chunkSize;
const groundTile = 1;
const wallTile = 2;

const walls = Array(worldWidth * worldHeight).fill(wallTile);
const objectsByChunk = new Map();

function index(x, y) {
    return y * worldWidth + x;
}

function carve(x, y) {
    if (x <= 0 || y <= 0 || x >= worldWidth - 1 || y >= worldHeight - 1) return;
    walls[index(x, y)] = 0;
}

function block(x, y) {
    if (x <= 0 || y <= 0 || x >= worldWidth - 1 || y >= worldHeight - 1) return;
    walls[index(x, y)] = wallTile;
}

function carveRect(x, y, w, h) {
    for (let yy = y; yy < y + h; yy++) {
        for (let xx = x; xx < x + w; xx++) {
            carve(xx, yy);
        }
    }
}

function carveH(x1, x2, y, width = 2) {
    const min = Math.min(x1, x2);
    const max = Math.max(x1, x2);

    for (let x = min; x <= max; x++) {
        for (let offset = 0; offset < width; offset++) {
            carve(x, y + offset);
        }
    }
}

function carveV(y1, y2, x, width = 2) {
    const min = Math.min(y1, y2);
    const max = Math.max(y1, y2);

    for (let y = min; y <= max; y++) {
        for (let offset = 0; offset < width; offset++) {
            carve(x + offset, y);
        }
    }
}

function roomCenter(room) {
    return {
        x: Math.floor(room.x + room.w / 2),
        y: Math.floor(room.y + room.h / 2)
    };
}

function addPillars(room, count) {
    for (let i = 0; i < count; i++) {
        const x = room.x + 3 + ((i * 5 + room.x) % Math.max(1, room.w - 7));
        const y = room.y + 3 + ((i * 3 + room.y) % Math.max(1, room.h - 7));

        block(x, y);
        block(x + 1, y);
        block(x, y + 1);
        block(x + 1, y + 1);
    }
}

function addObject(type, x, y, properties = {}) {
    const chunkX = Math.floor(x / chunkSize);
    const chunkY = Math.floor(y / chunkSize);
    const key = `${chunkX}_${chunkY}`;
    const localX = (x - chunkX * chunkSize) * tileSize + tileSize / 2;
    const localY = (y - chunkY * chunkSize) * tileSize + tileSize / 2;
    const list = objectsByChunk.get(key) ?? [];

    list.push({
        id: list.length + 1,
        name: `${type}_${x}_${y}`,
        type,
        x: localX,
        y: localY,
        width: tileSize,
        height: tileSize,
        point: true,
        properties: Object.entries(properties).map(([name, value]) => ({
            name,
            type: typeof value === "number" ? "int" : "string",
            value
        }))
    });

    objectsByChunk.set(key, list);
}

const rooms = [
    { id: "entrance", type: "entrance", x: 2, y: 4, w: 12, h: 9 },
    { id: "guard_01", type: "combat", x: 21, y: 5, w: 14, h: 10 },
    { id: "library", type: "lore", x: 45, y: 4, w: 13, h: 12 },
    { id: "crypt_01", type: "combat", x: 72, y: 6, w: 14, h: 10 },
    { id: "treasure_01", type: "treasure", x: 101, y: 4, w: 17, h: 12 },

    { id: "hall_01", type: "combat", x: 7, y: 26, w: 17, h: 13 },
    { id: "shrine", type: "shrine", x: 35, y: 28, w: 15, h: 11 },
    { id: "elite_01", type: "elite", x: 62, y: 24, w: 18, h: 14 },
    { id: "armory", type: "treasure", x: 94, y: 27, w: 20, h: 12 },

    { id: "cavern_01", type: "combat", x: 4, y: 53, w: 16, h: 15 },
    { id: "cavern_02", type: "combat", x: 30, y: 55, w: 18, h: 13 },
    { id: "well", type: "event", x: 58, y: 51, w: 16, h: 18 },
    { id: "crypt_02", type: "combat", x: 89, y: 54, w: 24, h: 15 },

    { id: "prison", type: "combat", x: 10, y: 84, w: 17, h: 15 },
    { id: "elite_02", type: "elite", x: 41, y: 82, w: 18, h: 17 },
    { id: "crossroads", type: "hub", x: 69, y: 86, w: 17, h: 13 },
    { id: "treasure_02", type: "treasure", x: 100, y: 80, w: 18, h: 20 },

    { id: "antechamber", type: "combat", x: 6, y: 110, w: 21, h: 12 },
    { id: "ritual", type: "event", x: 40, y: 108, w: 18, h: 14 },
    { id: "boss_gate", type: "elite", x: 72, y: 109, w: 20, h: 13 },
    { id: "boss", type: "boss", x: 103, y: 105, w: 20, h: 18 }
];

rooms.forEach((room) => {
    carveRect(room.x, room.y, room.w, room.h);

    if (room.type === "combat") addPillars(room, 1);
    if (room.type === "elite") addPillars(room, 2);
    if (room.type === "boss") addPillars(room, 4);
});

for (let i = 1; i < rooms.length; i++) {
    const a = roomCenter(rooms[i - 1]);
    const b = roomCenter(rooms[i]);
    const width = rooms[i].type === "boss" ? 3 : 2;

    if (i % 2 === 0) {
        carveH(a.x, b.x, a.y, width);
        carveV(a.y, b.y, b.x, width);
    } else {
        carveV(a.y, b.y, a.x, width);
        carveH(a.x, b.x, b.y, width);
    }
}

[
    ["guard_01", "cavern_02", 18],
    ["library", "well", 48],
    ["elite_01", "crossroads", 77],
    ["treasure_01", "treasure_02", 107]
].forEach(([fromId, toId, x]) => {
    const from = roomCenter(rooms.find((room) => room.id === fromId));
    const to = roomCenter(rooms.find((room) => room.id === toId));
    carveV(from.y, to.y, x, 2);
});

rooms.forEach((room) => {
    const center = roomCenter(room);

    if (room.type === "entrance") {
        addObject("player_spawn", center.x, center.y, { roomId: room.id });
    }

    if (room.type === "combat") {
        addObject("mob_spawn", center.x - 2, center.y, { roomId: room.id, tier: 1 });
        addObject("mob_spawn", center.x + 2, center.y + 1, { roomId: room.id, tier: 1 });
    }

    if (room.type === "elite") {
        addObject("mob_spawn", center.x - 2, center.y, { roomId: room.id, tier: 2 });
        addObject("elite_spawn", center.x + 2, center.y, { roomId: room.id, tier: 2 });
        addObject("door", room.x + 1, center.y, { roomId: room.id });
    }

    if (room.type === "treasure") {
        addObject("chest", center.x, center.y, { roomId: room.id, lootTier: 1 });
    }

    if (room.type === "shrine" || room.type === "event") {
        addObject("shrine", center.x, center.y, { roomId: room.id });
    }

    if (room.type === "boss") {
        addObject("boss_spawn", center.x, center.y, { roomId: room.id, tier: 5 });
        addObject("stairs_down", room.x + room.w - 3, room.y + room.h - 3, { roomId: room.id, targetMap: "deeper_dungeon" });
        addObject("door", room.x + 1, center.y, { roomId: room.id, lockedBy: "boss_key" });
    }
});

function chunkData(cx, cy) {
    const data = [];

    for (let y = 0; y < chunkSize; y++) {
        for (let x = 0; x < chunkSize; x++) {
            const worldX = cx * chunkSize + x;
            const worldY = cy * chunkSize + y;
            data.push(walls[index(worldX, worldY)]);
        }
    }

    return data;
}

function makeMap(cx, cy) {
    const key = `${cx}_${cy}`;

    return {
        infinite: false,
        orientation: "orthogonal",
        renderorder: "right-down",
        height: chunkSize,
        width: chunkSize,
        layers: [
            {
                data: Array(chunkSize * chunkSize).fill(groundTile),
                height: chunkSize,
                width: chunkSize,
                name: "Ground",
                opacity: 1,
                type: "tilelayer",
                visible: true,
                x: 0,
                y: 0
            },
            {
                data: chunkData(cx, cy),
                height: chunkSize,
                width: chunkSize,
                name: "Walls",
                opacity: 1,
                type: "tilelayer",
                visible: true,
                x: 0,
                y: 0
            },
            {
                draworder: "topdown",
                name: "Objects",
                objects: objectsByChunk.get(key) ?? [],
                opacity: 1,
                type: "objectgroup",
                visible: true,
                x: 0,
                y: 0
            }
        ],
        tilewidth: tileSize,
        tileheight: tileSize,
        type: "map",
        version: "1.10",
        tilesets: [
            {
                columns: 2,
                firstgid: 1,
                image: "../tiles/world_tiles.png",
                imageheight: 32,
                imagewidth: 64,
                margin: 0,
                name: "world_tiles",
                spacing: 0,
                tilecount: 2,
                tileheight: 32,
                tilewidth: 32
            }
        ]
    };
}

function toWorldObject(object, chunkKey) {
    const [chunkX, chunkY] = chunkKey.split("_").map(Number);
    const props = {};

    for (const prop of object.properties ?? []) {
        props[prop.name] = prop.value;
    }

    return {
        id: object.name,
        type: object.type,
        x: chunkX * chunkSize * tileSize + object.x,
        y: chunkY * chunkSize * tileSize + object.y,
        properties: props
    };
}

fs.mkdirSync(mapsDir, { recursive: true });
fs.mkdirSync(serverMapsDir, { recursive: true });

for (let cy = 0; cy < chunkRows; cy++) {
    for (let cx = 0; cx < chunkColumns; cx++) {
        const file = path.join(mapsDir, `map_chunk_${cx}_${cy}.json`);
        fs.writeFileSync(file, `${JSON.stringify(makeMap(cx, cy), null, 2)}\n`);
    }
}

const dungeonObjects = [];

for (const [chunkKey, objects] of objectsByChunk.entries()) {
    objects.forEach((object) => dungeonObjects.push(toWorldObject(object, chunkKey)));
}

const metadata = {
    id: "dead_forest_dungeon",
    name: "Dead Forest Catacombs",
    chunkColumns,
    chunkRows,
    chunkSize,
    tileSize,
    width: worldWidth * tileSize,
    height: worldHeight * tileSize,
    rooms: rooms.map((room) => ({
        ...room,
        center: roomCenter(room)
    })),
    objects: dungeonObjects
};

fs.writeFileSync(path.join(serverMapsDir, "dead_forest_dungeon.json"), `${JSON.stringify(metadata, null, 2)}\n`);

const openTiles = walls.filter((tile) => tile === 0).length;
const blockedTiles = walls.filter((tile) => tile === wallTile).length;
console.log(`Dungeon generated: ${rooms.length} rooms, ${dungeonObjects.length} objects, ${openTiles} open tiles, ${blockedTiles} wall tiles`);
