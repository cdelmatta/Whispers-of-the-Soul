import bcrypt from "bcrypt";
import { pool } from "../database/db.js";

// Estado inicial aplicado ao personagem no momento do cadastro.
const INITIAL_CHARACTER = {
    level: 1,
    xp: 0,
    gold: 25,
    hp: 100,
    maxHp: 100,
    mana: 50,
    maxMana: 50,
    x: 100,
    y: 200,
    currentMap: "dead_forest",
    strength: 10,
    defense: 5,
    agility: 6,
    intelligence: 4
};

// Itens entregues automaticamente para o jogador comecar a experiencia.
const INITIAL_ITEMS = [
    { itemId: 1, quantity: 1 },
    { itemId: 2, quantity: 1 },
    { itemId: 3, quantity: 3 },
    { itemId: 4, quantity: 5 }
];

// Faz o login buscando a conta no banco e comparando a senha digitada com o hash salvo.
export async function loginAccount(username, password) {
    const typedUsername = normalizeName(username);

    const accountResult = await pool.query(
        "SELECT id, username, password_hash FROM accounts WHERE username = $1",
        [typedUsername]
    );

    if (accountResult.rows.length === 0) {
        return {
            success: false,
            message: "Conta não encontrada."
        };
    }

    const account = accountResult.rows[0];

    const passwordIsValid = await bcrypt.compare(password, account.password_hash);

    if (!passwordIsValid) {
        return {
            success: false,
            message: "Senha inválida."
        };
    }

    const characterResult = await pool.query(
        `
        SELECT 
            id,
            account_id,
            name,
            level,
            xp,
            gold,
            hp,
            max_hp,
            mana,
            max_mana,
            x,
            y,
            current_map,
            strength,
            defense,
            agility,
            intelligence
        FROM characters
        WHERE account_id = $1
        ORDER BY id ASC
        LIMIT 1
        `,
        [account.id]
    );

    if (characterResult.rows.length === 0) {
        return {
            success: false,
            message: "Nenhum personagem encontrado para esta conta."
        };
    }

    return {
        success: true,
        account: {
            id: account.id,
            username: account.username
        },
        character: characterResult.rows[0]
    };
}

// Cria conta, personagem inicial e inventario padrao dentro de uma transacao.
export async function registerAccount(username, password, characterName) {
    const normalizedUsername = normalizeName(username);
    const normalizedCharacterName = normalizeName(characterName);

    if (!normalizedUsername || normalizedUsername.length < 3 || normalizedUsername.length > 50) {
        return {
            success: false,
            message: "O usuario precisa ter entre 3 e 50 caracteres."
        };
    }

    if (!normalizedCharacterName || normalizedCharacterName.length < 3 || normalizedCharacterName.length > 50) {
        return {
            success: false,
            message: "O nome do personagem precisa ter entre 3 e 50 caracteres."
        };
    }

    if (!password || password.length < 4) {
        return {
            success: false,
            message: "A senha precisa ter pelo menos 4 caracteres."
        };
    }

    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        const existingAccount = await client.query(
            "SELECT id FROM accounts WHERE LOWER(username) = LOWER($1)",
            [normalizedUsername]
        );

        if (existingAccount.rows.length > 0) {
            await client.query("ROLLBACK");
            return {
                success: false,
                message: "Ja existe uma conta com esse usuario."
            };
        }

        const passwordHash = await bcrypt.hash(password, 10);
        const accountResult = await client.query(
            "INSERT INTO accounts (username, password_hash) VALUES ($1, $2) RETURNING id, username",
            [normalizedUsername, passwordHash]
        );
        const account = accountResult.rows[0];

        const characterResult = await client.query(
            `
            INSERT INTO characters (
                account_id,
                name,
                level,
                xp,
                gold,
                hp,
                max_hp,
                mana,
                max_mana,
                x,
                y,
                current_map,
                strength,
                defense,
                agility,
                intelligence
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
            RETURNING
                id,
                account_id,
                name,
                level,
                xp,
                gold,
                hp,
                max_hp,
                mana,
                max_mana,
                x,
                y,
                current_map,
                strength,
                defense,
                agility,
                intelligence
            `,
            [
                account.id,
                normalizedCharacterName,
                INITIAL_CHARACTER.level,
                INITIAL_CHARACTER.xp,
                INITIAL_CHARACTER.gold,
                INITIAL_CHARACTER.hp,
                INITIAL_CHARACTER.maxHp,
                INITIAL_CHARACTER.mana,
                INITIAL_CHARACTER.maxMana,
                INITIAL_CHARACTER.x,
                INITIAL_CHARACTER.y,
                INITIAL_CHARACTER.currentMap,
                INITIAL_CHARACTER.strength,
                INITIAL_CHARACTER.defense,
                INITIAL_CHARACTER.agility,
                INITIAL_CHARACTER.intelligence
            ]
        );
        const character = characterResult.rows[0];

        for (const item of INITIAL_ITEMS) {
            await client.query(
                "INSERT INTO inventories (character_id, item_id, quantity) VALUES ($1, $2, $3)",
                [character.id, item.itemId, item.quantity]
            );
        }

        await client.query("COMMIT");

        return {
            success: true,
            account,
            character
        };
    } catch (error) {
        await client.query("ROLLBACK");
        console.error("[AUTH] Erro ao cadastrar conta:", error.message);

        return {
            success: false,
            message: "Nao foi possivel criar a conta agora."
        };
    } finally {
        client.release();
    }
}

// Normaliza entradas de texto para evitar espacos extras e valores nulos.
function normalizeName(value) {
    return String(value ?? "").trim();
}
