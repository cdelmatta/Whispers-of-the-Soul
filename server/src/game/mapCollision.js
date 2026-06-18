import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

// Tamanho do mundo em tiles e chunks, usado para traduzir coordenadas para o mapa.
const TILE_SIZE = 32;
const CHUNK_TILES = 16;
const CHUNK_SIZE = TILE_SIZE * CHUNK_TILES;
const PLAYER_RADIUS = 14;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const mapsDir = path.resolve(__dirname, "../../../client/src/assets/maps");
const chunks = new Map();
let minChunkX = 0;
let minChunkY = 0;
let maxChunkX = 0;
let maxChunkY = 0;

// Carrega os chunks exportados pelo cliente e extrai apenas a camada de colisao.
function loadChunks() {
    if (!fs.existsSync(mapsDir)) {
        console.warn(`[MAP] Pasta de chunks nao encontrada: ${mapsDir}`);
        return;
    }

    fs.readdirSync(mapsDir).forEach((file) => {
        const match = file.match(/^map_chunk_(-?\d+)_(-?\d+)\.json$/);

        if (!match) return;

        const map = JSON.parse(fs.readFileSync(path.join(mapsDir, file), "utf8"));
        const wallLayer = map.layers.find((layer) => layer.name === "Walls");

        if (!wallLayer) return;

        const chunkX = Number(match[1]);
        const chunkY = Number(match[2]);

        minChunkX = Math.min(minChunkX, chunkX);
        minChunkY = Math.min(minChunkY, chunkY);
        maxChunkX = Math.max(maxChunkX, chunkX);
        maxChunkY = Math.max(maxChunkY, chunkY);

        chunks.set(`${chunkX}_${chunkY}`, {
            width: map.width,
            height: map.height,
            walls: wallLayer.data
        });
    });

    console.log(`[MAP] Chunks de colisao carregados: ${chunks.size}`);
}

// Verifica se um tile especifico esta bloqueado pela camada de paredes.
function isTileBlocked(x, y) {
    const chunkX = Math.floor(x / CHUNK_SIZE);
    const chunkY = Math.floor(y / CHUNK_SIZE);
    const chunk = chunks.get(`${chunkX}_${chunkY}`);

    if (!chunk) {
        return true;
    }

    const localX = x - chunkX * CHUNK_SIZE;
    const localY = y - chunkY * CHUNK_SIZE;
    const tileX = Math.floor(localX / TILE_SIZE);
    const tileY = Math.floor(localY / TILE_SIZE);

    if (tileX < 0 || tileY < 0 || tileX >= chunk.width || tileY >= chunk.height) {
        return true;
    }

    return chunk.walls[tileY * chunk.width + tileX] === 2;
}

// Faz teste de colisao considerando os quatro cantos do raio do personagem.
export function isPositionBlocked(x, y, radius = PLAYER_RADIUS) {
    return (
        isTileBlocked(x - radius, y - radius) ||
        isTileBlocked(x + radius, y - radius) ||
        isTileBlocked(x - radius, y + radius) ||
        isTileBlocked(x + radius, y + radius)
    );
}

// Calcula os limites do mapa inteiro a partir dos chunks carregados.
export function getWorldBounds() {
    return {
        minX: minChunkX * CHUNK_SIZE,
        minY: minChunkY * CHUNK_SIZE,
        maxX: (maxChunkX + 1) * CHUNK_SIZE - 1,
        maxY: (maxChunkY + 1) * CHUNK_SIZE - 1,
        width: (maxChunkX - minChunkX + 1) * CHUNK_SIZE,
        height: (maxChunkY - minChunkY + 1) * CHUNK_SIZE
    };
}

loadChunks();
