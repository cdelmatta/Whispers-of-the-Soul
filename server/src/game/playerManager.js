import { getWorldBounds, isPositionBlocked } from "./mapCollision.js";
import { pool } from "../database/db.js";
import { getPlayerSpawnPoint } from "./dungeonData.js";
import { applyXpGain, getXpRequiredForNextLevel } from "./levelSystem.js";

// Estado em memoria de todos os jogadores conectados.
const players = {};
const PLAYER_COLLISION_DISTANCE = 36;
const MANA_REGEN_PER_SECOND = 4;
const PLAYER_RESPAWN_TIME = 4;
const SPAWN_SPACING = 48;
const SPAWN_SEARCH_RINGS = 5;

// Converte os dados persistidos do personagem em um jogador ativo dentro do mundo.
export function createPlayerFromCharacter(connectionId, account, character) {
    const spawn = getPlayerSpawnPoint();
    const startPosition = getSafeSpawnPosition(character.x, character.y, connectionId);

    players[connectionId] = {
        id: connectionId,

        accountId: account.id,
        characterId: character.id,

        x: startPosition.x,
        y: startPosition.y,
        spawnX: spawn.x,
        spawnY: spawn.y,

        targetX: startPosition.x,
        targetY: startPosition.y,

        speed: 180,
        attackPower: 18 + character.intelligence * 2,
        criticalChance: 0.08,
        criticalMultiplier: 1.6,
        attackRange: 260,
        attackCooldown: 1,
        attackTimer: 0,
        skillCooldowns: {},
        dead: character.hp <= 0,
        respawnTimer: 0,
        deathNotified: false,

        hp: character.hp,
        maxHp: character.max_hp,

        mana: character.mana,
        maxMana: character.max_mana,

        nome: character.name,

        level: character.level,
        xp: character.xp,
        xpToNextLevel: getXpRequiredForNextLevel(character.level),
        gold: character.gold,
        quests: {},

        currentMap: character.current_map,

        stats: {
            strength: character.strength,
            defense: character.defense,
            agility: character.agility,
            intelligence: character.intelligence
        }
    };

    return players[connectionId];
}

// Remove o jogador da memoria quando a conexao fecha.
export function removePlayer(id) {
    delete players[id];
}

// Exponde todos os jogadores ativos para o loop do mundo.
export function getPlayers() {
    return players;
}

// Busca um jogador especifico pela conexao.
export function getPlayer(id) {
    return players[id];
}

// Define um novo destino de movimento validando limites, colisao e estado do jogador.
export function setPlayerDestination(id, x, y) {
    const player = players[id];

    if (!player) {
        return false;
    }

    if (player.dead || player.hp <= 0) {
        return false;
    }

    if (typeof x !== "number" || typeof y !== "number") {
        return false;
    }

    if (Number.isNaN(x) || Number.isNaN(y)) {
        return false;
    }

    const bounds = getWorldBounds();
    const minX = bounds.minX;
    const minY = bounds.minY;
    const maxX = bounds.maxX;
    const maxY = bounds.maxY;

    const safeX = Math.max(minX, Math.min(maxX, x));
    const safeY = Math.max(minY, Math.min(maxY, y));

    if (isPositionBlocked(safeX, safeY) || isPositionOccupied(safeX, safeY, id)) {
        return false;
    }

    player.targetX = safeX;
    player.targetY = safeY;

    return true;
}

// Atualiza regeneracao, cooldowns, respawn e movimento a cada tick.
export function updatePlayers(deltaTime) {
    Object.values(players).forEach((player) => {
        if (player.dead) {
            updateDeadPlayer(player, deltaTime);
            return;
        }

        player.attackTimer = Math.max(0, player.attackTimer - deltaTime);
        player.mana = Math.min(player.maxMana, player.mana + MANA_REGEN_PER_SECOND * deltaTime);
        updateSkillCooldowns(player, deltaTime);
        updatePlayerMovement(player, deltaTime);
    });
}

// Coloca o jogador em estado de morte e prepara o respawn.
export function markPlayerDead(player) {
    if (!player || player.dead) return;

    player.dead = true;
    player.deathNotified = false;
    player.respawnTimer = PLAYER_RESPAWN_TIME;
    player.hp = 0;
    player.targetX = player.x;
    player.targetY = player.y;
    player.skillCooldowns = {};
}

// Conta o tempo de respawn e restaura o jogador em um ponto seguro.
function updateDeadPlayer(player, deltaTime) {
    player.respawnTimer = Math.max(0, player.respawnTimer - deltaTime);

    if (player.respawnTimer > 0) return;

    const spawnPosition = getSafeSpawnPosition(player.spawnX, player.spawnY, player.id);

    player.x = spawnPosition.x;
    player.y = spawnPosition.y;
    player.targetX = spawnPosition.x;
    player.targetY = spawnPosition.y;
    player.hp = player.maxHp;
    player.mana = player.maxMana;
    player.dead = false;
    player.deathNotified = false;
    player.skillCooldowns = {};
    player.attackTimer = 0;

    persistPlayerSnapshot(player);
}

// Persiste alguns campos importantes apos o respawn para manter o banco sincronizado.
async function persistPlayerSnapshot(player) {
    try {
        await pool.query(
            "UPDATE characters SET hp = $1, mana = $2, x = $3, y = $4 WHERE id = $5",
            [Math.floor(player.hp), Math.floor(player.mana), Math.floor(player.x), Math.floor(player.y), player.characterId]
        );
    } catch (error) {
        console.error("[DATABASE] Erro ao persistir respawn:", error.message);
    }
}

// Entrega ao cliente um unico aviso de morte por ciclo de respawn.
export function consumeDeathNotification(player) {
    if (!player?.dead || player.deathNotified) {
        return null;
    }

    player.deathNotified = true;

    return {
        tipo: "playerDeath",
        playerId: player.id,
        respawnTime: player.respawnTimer,
        message: "você morreu"
    };
}

// Soma XP e gold, processa level up e persiste a progressao principal.
export async function addPlayerRewards(id, xp, gold) {
    const player = players[id];

    if (!player) {
        return {
            success: false,
            reason: "player_not_found"
        };
    }

    const levelResult = applyXpGain(player.level, player.xp, xp);
    player.level = levelResult.level;
    player.xp = levelResult.xp;
    player.xpToNextLevel = levelResult.xpToNextLevel;
    player.gold += gold;

    try {
        await pool.query(
            "UPDATE characters SET level = $1, xp = $2, gold = $3 WHERE id = $4",
            [player.level, player.xp, player.gold, player.characterId]
        );
    } catch (error) {
        console.error("[DATABASE] Erro ao persistir level/XP/gold:", error.message);
    }

    return {
        success: true,
        oldLevel: levelResult.oldLevel,
        level: player.level,
        xp: player.xp,
        xpToNextLevel: player.xpToNextLevel,
        leveledUp: levelResult.leveledUp,
        levelsGained: levelResult.levelsGained,
        gold: player.gold
    };
}

// Cura o jogador, respeitando morte e limite maximo de HP.
export async function healPlayer(player, amount) {
    if (!player) {
        return { success: false, reason: "player_not_found" };
    }

    if (player.dead || player.hp <= 0) {
        return { success: false, reason: "player_dead" };
    }

    if (player.hp >= player.maxHp) {
        return { success: false, reason: "full_health" };
    }

    const oldHp = player.hp;
    player.hp = Math.min(player.maxHp, player.hp + amount);
    const healed = Math.floor(player.hp - oldHp);

    try {
        await pool.query(
            "UPDATE characters SET hp = $1 WHERE id = $2",
            [Math.floor(player.hp), player.characterId]
        );
    } catch (error) {
        console.error("[DATABASE] Erro ao persistir cura:", error.message);
    }

    return {
        success: true,
        healed,
        hp: Math.floor(player.hp),
        maxHp: player.maxHp
    };
}

// Guarda cooldowns por habilidade no estado do jogador.
export function setPlayerSkillCooldown(player, skillId, cooldown) {
    player.skillCooldowns[skillId] = cooldown;
    player.attackTimer = Math.max(player.attackTimer, Math.min(cooldown, 0.35));
}

// Reduz cooldowns ativos e remove os que chegaram a zero.
function updateSkillCooldowns(player, deltaTime) {
    Object.keys(player.skillCooldowns).forEach((skillId) => {
        player.skillCooldowns[skillId] = Math.max(0, player.skillCooldowns[skillId] - deltaTime);

        if (player.skillCooldowns[skillId] === 0) {
            delete player.skillCooldowns[skillId];
        }
    });
}

// Impede que dois jogadores ocupem praticamente o mesmo ponto.
function isPositionOccupied(x, y, ignoredPlayerId) {
    return Object.values(players).some((player) => {
        if (player.id === ignoredPlayerId) return false;

        const dx = player.x - x;
        const dy = player.y - y;

        return Math.sqrt(dx * dx + dy * dy) < PLAYER_COLLISION_DISTANCE;
    });
}

// Busca um ponto livre perto do spawn para evitar nascer dentro de parede ou outro jogador.
function getSafeSpawnPosition(baseX, baseY, ignoredPlayerId) {
    const bounds = getWorldBounds();
    const candidates = [{ x: baseX, y: baseY }];

    for (let ring = 1; ring <= SPAWN_SEARCH_RINGS; ring += 1) {
        const radius = ring * SPAWN_SPACING;

        for (let angle = 0; angle < 360; angle += 45) {
            const radians = degToRad(angle);
            candidates.push({
                x: baseX + Math.cos(radians) * radius,
                y: baseY + Math.sin(radians) * radius
            });
        }
    }

    for (const candidate of candidates) {
        const x = Math.max(bounds.minX, Math.min(bounds.maxX, candidate.x));
        const y = Math.max(bounds.minY, Math.min(bounds.maxY, candidate.y));

        if (!isPositionBlocked(x, y) && !isPositionOccupied(x, y, ignoredPlayerId)) {
            return { x, y };
        }
    }

    return {
        x: Math.max(bounds.minX, Math.min(bounds.maxX, baseX)),
        y: Math.max(bounds.minY, Math.min(bounds.maxY, baseY))
    };
}

function degToRad(angle) {
    return angle * Math.PI / 180;
}

// Move o jogador em direcao ao destino com verificacao de bloqueio no caminho.
function updatePlayerMovement(player, deltaTime) {
    const dx = player.targetX - player.x;
    const dy = player.targetY - player.y;

    const distance = Math.sqrt(dx * dx + dy * dy);

    if (distance < 1) {
        player.x = player.targetX;
        player.y = player.targetY;
        return;
    }

    const directionX = dx / distance;
    const directionY = dy / distance;

    const moveDistance = player.speed * deltaTime;

    if (moveDistance >= distance) {
        if (isPositionBlocked(player.targetX, player.targetY) || isPositionOccupied(player.targetX, player.targetY, player.id)) {
            player.targetX = player.x;
            player.targetY = player.y;
            return;
        }

        player.x = player.targetX;
        player.y = player.targetY;
        return;
    }

    const nextX = player.x + directionX * moveDistance;
    const nextY = player.y + directionY * moveDistance;

    if (isPositionBlocked(nextX, nextY) || isPositionOccupied(nextX, nextY, player.id)) {
        player.targetX = player.x;
        player.targetY = player.y;
        return;
    }

    player.x = nextX;
    player.y = nextY;
}
