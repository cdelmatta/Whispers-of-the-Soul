import { pool } from "../database/db.js";

const itemCache = new Map();

export async function loadItems() {
    if (itemCache.size > 0) return itemCache;

    const result = await pool.query(
        "SELECT id, name, type, description, attack, defense, value, stackable FROM items ORDER BY id"
    );

    result.rows.forEach((item) => {
        itemCache.set(item.id, item);
    });

    return itemCache;
}

export async function getInventory(characterId) {
    await loadItems();

    const result = await pool.query(
        `
        SELECT
            inventories.id,
            inventories.item_id,
            inventories.quantity,
            items.name,
            items.type,
            items.description,
            items.attack,
            items.defense,
            items.value,
            items.stackable
        FROM inventories
        JOIN items ON items.id = inventories.item_id
        WHERE inventories.character_id = $1
        ORDER BY inventories.id
        `,
        [characterId]
    );

    return result.rows.map(toPublicInventoryItem);
}

export async function getInventoryItem(characterId, inventoryId) {
    await loadItems();

    const result = await pool.query(
        `
        SELECT
            inventories.id,
            inventories.item_id,
            inventories.quantity,
            items.name,
            items.type,
            items.description,
            items.attack,
            items.defense,
            items.value,
            items.stackable
        FROM inventories
        JOIN items ON items.id = inventories.item_id
        WHERE inventories.character_id = $1 AND inventories.id = $2
        LIMIT 1
        `,
        [characterId, inventoryId]
    );

    if (result.rows.length === 0) return null;

    return toPublicInventoryItem(result.rows[0]);
}

export async function addItemToInventory(characterId, itemId, quantity = 1) {
    await loadItems();

    const item = itemCache.get(itemId);

    if (!item) {
        return { success: false, reason: "item_not_found" };
    }

    if (item.stackable) {
        const existing = await pool.query(
            "SELECT id, quantity FROM inventories WHERE character_id = $1 AND item_id = $2 ORDER BY id LIMIT 1",
            [characterId, itemId]
        );

        if (existing.rows.length > 0) {
            await pool.query(
                "UPDATE inventories SET quantity = quantity + $1 WHERE id = $2",
                [quantity, existing.rows[0].id]
            );

            return { success: true, item, quantity };
        }
    }

    await pool.query(
        "INSERT INTO inventories (character_id, item_id, quantity) VALUES ($1, $2, $3)",
        [characterId, itemId, quantity]
    );

    return { success: true, item, quantity };
}

export async function removeItemFromInventory(characterId, inventoryId, quantity = 1) {
    await loadItems();

    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        const result = await client.query(
            `
            SELECT
                inventories.id,
                inventories.item_id,
                inventories.quantity,
                items.name,
                items.type,
                items.description,
                items.attack,
                items.defense,
                items.value,
                items.stackable
            FROM inventories
            JOIN items ON items.id = inventories.item_id
            WHERE inventories.id = $1 AND inventories.character_id = $2
            FOR UPDATE
            `,
            [inventoryId, characterId]
        );

        if (result.rows.length === 0) {
            await client.query("ROLLBACK");
            return { success: false, reason: "inventory_item_not_found" };
        }

        const item = result.rows[0];
        const removeQuantity = Math.max(1, Math.min(quantity, item.quantity));

        if (item.quantity > removeQuantity) {
            await client.query(
                "UPDATE inventories SET quantity = quantity - $1 WHERE id = $2",
                [removeQuantity, inventoryId]
            );
        } else {
            await client.query(
                "DELETE FROM inventories WHERE id = $1",
                [inventoryId]
            );
        }

        await client.query("COMMIT");

        return {
            success: true,
            item: toPublicInventoryItem({
                ...item,
                quantity: removeQuantity
            }),
            quantity: removeQuantity
        };
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
}

function toPublicInventoryItem(row) {
    return {
        inventoryId: row.id,
        itemId: row.item_id,
        quantity: row.quantity,
        name: row.name,
        type: row.type,
        description: row.description,
        attack: row.attack,
        defense: row.defense,
        value: row.value,
        stackable: row.stackable
    };
}
