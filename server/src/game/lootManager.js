import { getDungeonObjectsByType } from "./dungeonData.js";
import { addItemToInventory, getInventory, removeItemFromInventory } from "./inventoryManager.js";

// Distancia maxima para interagir com drops e baus.
const LOOT_RANGE = 72;
const drops = {};
const chests = {};

// Tabelas de recompensa por tipo de inimigo.
const LOOT_TABLES = {
    mob_spawn: [
        { itemId: 4, min: 1, max: 2, chance: 0.9 },
        { itemId: 3, min: 1, max: 1, chance: 0.25 },
        { itemId: 5, min: 1, max: 2, chance: 0.35 }
    ],
    elite_spawn: [
        { itemId: 4, min: 2, max: 4, chance: 1 },
        { itemId: 3, min: 1, max: 2, chance: 0.55 },
        { itemId: 5, min: 2, max: 4, chance: 0.5 }
    ],
    boss_spawn: [
        { itemId: 4, min: 6, max: 10, chance: 1 },
        { itemId: 3, min: 3, max: 5, chance: 1 },
        { itemId: 1, min: 1, max: 1, chance: 0.75 }
    ]
};

// Rotulos amigaveis usados nas mensagens enviadas ao cliente.
const ITEM_LABELS = {
    1: "Espada Enferrujada",
    2: "Manto Rasgado",
    3: "Poção Pequena de Vida",
    4: "Fragmento de Alma",
    5: "Madeira Seca"
};

function distance(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y);
}

// Gera uma quantidade aleatoria dentro da faixa configurada na tabela de loot.
function rollQuantity(entry) {
    return entry.min + Math.floor(Math.random() * (entry.max - entry.min + 1));
}

// Cria os baus fixos do mapa com conteudo inicial.
export function initializeChests() {
    if (Object.keys(chests).length > 0) return;

    getDungeonObjectsByType("chest").forEach((chest, index) => {
        const tier = chest.properties?.lootTier ?? 1;
        const contents = [
            { itemId: 4, quantity: 2 + tier },
            { itemId: 3, quantity: 1 },
            index % 2 === 0 ? { itemId: 5, quantity: 3 } : { itemId: 2, quantity: 1 }
        ];

        chests[chest.id] = {
            id: chest.id,
            x: chest.x,
            y: chest.y,
            opened: false,
            depleted: false,
            contents
        };
    });

    console.log(`[LOOT] Baus carregados: ${Object.keys(chests).length}`);
}

// Converte a morte de um mob em um drop fisico no chao.
export function createMobDrop(mob) {
    const table = LOOT_TABLES[mob.type] ?? LOOT_TABLES.mob_spawn;
    const items = table
        .filter((entry) => Math.random() <= entry.chance)
        .map((entry) => ({
            itemId: entry.itemId,
            quantity: rollQuantity(entry),
            name: ITEM_LABELS[entry.itemId] ?? `Item ${entry.itemId}`
        }));

    if (items.length === 0) return null;

    const id = `drop_${mob.id}_${Date.now()}`;

    drops[id] = {
        id,
        x: mob.x,
        y: mob.y,
        items,
        createdAt: Date.now()
    };

    return drops[id];
}

// Permite largar um item do inventario no mundo.
export async function createInventoryDrop(player, inventoryId, x, y) {
    const result = await removeItemFromInventory(player.characterId, inventoryId, 1);

    if (!result.success) {
        return result;
    }

    const dropX = Number.isFinite(x) ? x : player.x;
    const dropY = Number.isFinite(y) ? y : player.y;
    const id = `drop_${player.id}_${inventoryId}_${Date.now()}`;
    const item = {
        itemId: result.item.itemId,
        quantity: result.quantity,
        name: result.item.name
    };

    drops[id] = {
        id,
        x: Math.max(0, Math.floor(dropX)),
        y: Math.max(0, Math.floor(dropY)),
        items: [item],
        createdAt: Date.now()
    };

    return {
        success: true,
        tipo: "inventoryDropped",
        droppedItems: [item],
        drop: toPublicDropState(drops[id]),
        inventory: await getInventory(player.characterId)
    };
}

// Exponde o estado atual dos drops vivos no mapa.
export function getDrops() {
    return drops;
}

// Exponde os baus do dungeon, garantindo inicializacao previa.
export function getChests() {
    initializeChests();
    return chests;
}

// Coleta todos os itens de um drop se o jogador estiver perto o bastante.
export async function pickupDrop(player, dropId) {
    const drop = drops[dropId];

    if (!drop) {
        return { success: false, reason: "drop_not_found" };
    }

    if (distance(player, drop) > LOOT_RANGE) {
        return { success: false, reason: "too_far" };
    }

    for (const item of drop.items) {
        await addItemToInventory(player.characterId, item.itemId, item.quantity);
    }

    delete drops[dropId];

    return {
        success: true,
        tipo: "lootResult",
        source: "drop",
        pickedItems: drop.items,
        inventory: await getInventory(player.characterId)
    };
}

// Abre um bau e devolve o conteudo visivel sem remover os itens ainda.
export function openChest(player, chestId) {
    initializeChests();
    const chest = chests[chestId];

    if (!chest) {
        return { success: false, reason: "chest_not_found" };
    }

    if (distance(player, chest) > LOOT_RANGE) {
        return { success: false, reason: "too_far" };
    }

    chest.opened = true;

    return {
        success: true,
        tipo: "chestOpened",
        chestId,
        contents: chest.contents.map((item) => ({
            ...item,
            name: ITEM_LABELS[item.itemId] ?? `Item ${item.itemId}`
        }))
    };
}

// Transfere um item especifico do bau para o inventario do jogador.
export async function takeChestItem(player, chestId, itemIndex) {
    initializeChests();
    const chest = chests[chestId];

    if (!chest) {
        return { success: false, reason: "chest_not_found" };
    }

    if (distance(player, chest) > LOOT_RANGE) {
        return { success: false, reason: "too_far" };
    }

    const item = chest.contents[itemIndex];

    if (!item) {
        return { success: false, reason: "item_not_found" };
    }

    await addItemToInventory(player.characterId, item.itemId, item.quantity);
    chest.contents.splice(itemIndex, 1);
    chest.opened = true;
    chest.depleted = chest.contents.length === 0;

    return {
        success: true,
        tipo: "lootResult",
        source: "chest",
        chestId,
        pickedItems: [{ ...item, name: ITEM_LABELS[item.itemId] ?? `Item ${item.itemId}` }],
        chestContents: chest.contents.map((remaining) => ({
            ...remaining,
            name: ITEM_LABELS[remaining.itemId] ?? `Item ${remaining.itemId}`
        })),
        inventory: await getInventory(player.characterId)
    };
}

// Resume o estado de um drop para ser enviado ao cliente.
export function toPublicDropState(drop) {
    return {
        id: drop.id,
        x: drop.x,
        y: drop.y,
        items: drop.items
    };
}

// Resume o estado visual de um bau para o cliente.
export function toPublicChestState(chest) {
    return {
        id: chest.id,
        x: chest.x,
        y: chest.y,
        opened: chest.opened,
        depleted: chest.depleted
    };
}
