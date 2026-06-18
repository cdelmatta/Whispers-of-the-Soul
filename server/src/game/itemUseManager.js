import { getInventory, getInventoryItem, removeItemFromInventory } from "./inventoryManager.js";
import { healPlayer } from "./playerManager.js";

// Identificadores e efeitos do consumivel de cura usado pelo jogo.
const HEALTH_POTION_ITEM_ID = 3;
const HEALTH_POTION_HEAL = 20;

// Consome um item do inventario se ele puder ser usado no estado atual do jogador.
export async function useInventoryItem(player, inventoryId) {
    if (!player) {
        return { success: false, tipo: "itemUsed", reason: "player_not_found" };
    }

    const item = await getInventoryItem(player.characterId, inventoryId);

    if (!item) {
        return { success: false, tipo: "itemUsed", reason: "inventory_item_not_found" };
    }

    if (item.itemId !== HEALTH_POTION_ITEM_ID) {
        return { success: false, tipo: "itemUsed", reason: "item_not_usable" };
    }

    if (player.dead || player.hp <= 0) {
        return { success: false, tipo: "itemUsed", reason: "player_dead" };
    }

    if (player.hp >= player.maxHp) {
        return { success: false, tipo: "itemUsed", reason: "full_health" };
    }

    const removeResult = await removeItemFromInventory(player.characterId, inventoryId, 1);

    if (!removeResult.success) {
        return { success: false, tipo: "itemUsed", reason: removeResult.reason };
    }

    const healResult = await healPlayer(player, HEALTH_POTION_HEAL);

    return {
        success: true,
        tipo: "itemUsed",
        itemId: item.itemId,
        itemName: item.name,
        healed: healResult.healed,
        hp: healResult.hp,
        maxHp: healResult.maxHp,
        inventory: await getInventory(player.characterId)
    };
}

// Atalho para usar a primeira pocao de vida encontrada no inventario.
export async function useHealthPotion(player) {
    if (!player) {
        return { success: false, tipo: "itemUsed", reason: "player_not_found" };
    }

    const inventory = await getInventory(player.characterId);
    const potion = inventory.find((item) => item.itemId === HEALTH_POTION_ITEM_ID);

    if (!potion) {
        return { success: false, tipo: "itemUsed", reason: "health_potion_not_found" };
    }

    return useInventoryItem(player, potion.inventoryId);
}
