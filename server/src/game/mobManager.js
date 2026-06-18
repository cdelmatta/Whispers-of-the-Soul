import { getMobSpawnPoints } from "./dungeonData.js";
import { isPositionBlocked } from "./mapCollision.js";
import { getSkillDefinition } from "./skillDefinitions.js";
import { markPlayerDead } from "./playerManager.js";
import { createMobDrop } from "./lootManager.js";

// Estado em memoria dos mobs ativos no servidor.
const mobs = {};
const MOB_COLLISION_DISTANCE = 28;
const DEFAULT_MAP = "dead_forest";
const MOB_RESPAWN_TIME = 12;

// Estatisticas base por tipo de spawn do dungeon.
const MOB_TEMPLATES = {
    mob_spawn: {
        name: "Sussurro Vazio",
        level: 1,
        maxHp: 45,
        attackPower: 8,
        defense: 2,
        criticalChance: 0.05,
        criticalMultiplier: 1.5,
        speed: 85,
        aggroRange: 260,
        attackRange: 42,
        attackCooldown: 1.4,
        xpReward: 8,
        goldReward: 2
    },
    elite_spawn: {
        name: "Sentinela Corrompido",
        level: 3,
        maxHp: 120,
        attackPower: 16,
        defense: 6,
        criticalChance: 0.1,
        criticalMultiplier: 1.75,
        speed: 70,
        aggroRange: 320,
        attackRange: 48,
        attackCooldown: 1.7,
        xpReward: 28,
        goldReward: 8
    },
    boss_spawn: {
        name: "Eco do Rei Sepulto",
        level: 6,
        maxHp: 420,
        attackPower: 32,
        defense: 12,
        criticalChance: 0.14,
        criticalMultiplier: 2,
        speed: 55,
        aggroRange: 420,
        attackRange: 58,
        attackCooldown: 2.1,
        xpReward: 180,
        goldReward: 45
    }
};

function getDistanceSquared(a, b) {
    const dx = a.x - b.x;
    const dy = a.y - b.y;

    return dx * dx + dy * dy;
}

function getDistance(a, b) {
    return Math.sqrt(getDistanceSquared(a, b));
}

// Cria a entidade de mob a partir de um ponto de spawn do mapa.
function createMobFromSpawn(spawn, index) {
    const template = MOB_TEMPLATES[spawn.type] ?? MOB_TEMPLATES.mob_spawn;
    const tier = spawn.properties?.tier ?? 1;

    return {
        id: `mob_${index + 1}`,
        spawnId: spawn.id,
        type: spawn.type,
        name: template.name,
        level: template.level,
        x: spawn.x,
        y: spawn.y,
        spawnX: spawn.x,
        spawnY: spawn.y,
        targetX: spawn.x,
        targetY: spawn.y,
        currentMap: DEFAULT_MAP,
        hp: template.maxHp,
        maxHp: template.maxHp,
        attackPower: template.attackPower,
        defense: template.defense,
        criticalChance: template.criticalChance,
        criticalMultiplier: template.criticalMultiplier,
        speed: template.speed,
        aggroRange: template.aggroRange,
        attackRange: template.attackRange,
        attackCooldown: template.attackCooldown,
        attackTimer: 0,
        respawnTimer: 0,
        targetPlayerId: null,
        state: "idle",
        tier,
        xpReward: template.xpReward,
        goldReward: template.goldReward,
        alive: true
    };
}

// Inicializa todos os mobs uma unica vez quando o mundo precisa deles.
export function initializeMobs() {
    if (Object.keys(mobs).length > 0) return;

    getMobSpawnPoints().forEach((spawn, index) => {
        const mob = createMobFromSpawn(spawn, index);
        mobs[mob.id] = mob;
    });

    console.log(`[MOBS] Mobs criados: ${Object.keys(mobs).length}`);
}

// Exponde a colecao viva de mobs para o restante do servidor.
export function getMobs() {
    return mobs;
}

// Atualiza IA, perseguicao, ataque e respawn dos mobs a cada tick do mundo.
export function updateMobs(deltaTime, players) {
    initializeMobs();

    Object.values(mobs).forEach((mob) => {
        if (!mob.alive) {
            updateDeadMob(mob, deltaTime);
            return;
        }

        mob.attackTimer = Math.max(0, mob.attackTimer - deltaTime);

        const target = findTargetPlayer(mob, players);

        if (!target) {
            mob.targetPlayerId = null;
            mob.state = "idle";
            returnToSpawn(mob, deltaTime);
            return;
        }

        mob.targetPlayerId = target.id;

        const distance = getDistance(mob, target);

        if (distance <= mob.attackRange) {
            mob.state = "attacking";
            attackPlayer(mob, target);
            return;
        }

        mob.state = "chasing";
        moveMobToward(mob, target.x, target.y, deltaTime);
    });
}

// Controla o contador de respawn e restaura o mob quando o tempo termina.
function updateDeadMob(mob, deltaTime) {
    mob.respawnTimer = Math.max(0, mob.respawnTimer - deltaTime);

    if (mob.respawnTimer > 0) return;

    mob.x = mob.spawnX;
    mob.y = mob.spawnY;
    mob.targetX = mob.spawnX;
    mob.targetY = mob.spawnY;
    mob.hp = mob.maxHp;
    mob.alive = true;
    mob.state = "idle";
    mob.targetPlayerId = null;
    mob.attackTimer = 0;

    console.log(`[MOB RESPAWN] ${mob.name} renasceu.`);
}

// Escolhe o jogador mais proximo dentro do alcance de aggro.
function findTargetPlayer(mob, players) {
    let bestTarget = null;
    let bestDistanceSquared = mob.aggroRange * mob.aggroRange;

    Object.values(players).forEach((player) => {
        if (player.currentMap !== mob.currentMap || player.hp <= 0) return;

        const distanceSquared = getDistanceSquared(mob, player);

        if (distanceSquared < bestDistanceSquared) {
            bestDistanceSquared = distanceSquared;
            bestTarget = player;
        }
    });

    return bestTarget;
}

// Faz o mob voltar ao ponto de origem quando perde o alvo.
function returnToSpawn(mob, deltaTime) {
    if (getDistance(mob, { x: mob.spawnX, y: mob.spawnY }) < 2) {
        mob.x = mob.spawnX;
        mob.y = mob.spawnY;
        return;
    }

    moveMobToward(mob, mob.spawnX, mob.spawnY, deltaTime);
}

// Move o mob tentando varias direcoes para contornar bloqueios simples do mapa.
function moveMobToward(mob, x, y, deltaTime) {
    const dx = x - mob.x;
    const dy = y - mob.y;
    const distance = Math.sqrt(dx * dx + dy * dy);

    if (distance < 1) return;

    const moveDistance = mob.speed * deltaTime;
    const step = Math.min(moveDistance, distance);
    const directAngle = Math.atan2(dy, dx);
    const candidateAngles = [
        directAngle,
        directAngle + Math.PI / 8,
        directAngle - Math.PI / 8,
        directAngle + Math.PI / 4,
        directAngle - Math.PI / 4,
        directAngle + Math.PI / 2,
        directAngle - Math.PI / 2,
        directAngle + Math.PI * 0.75,
        directAngle - Math.PI * 0.75
    ];
    let bestMove = null;
    let bestDistance = distance;

    for (const angle of candidateAngles) {
        const nextX = mob.x + Math.cos(angle) * step;
        const nextY = mob.y + Math.sin(angle) * step;

        if (isPositionBlocked(nextX, nextY) || isMobPositionOccupied(nextX, nextY, mob.id)) {
            continue;
        }

        const candidateDistance = getDistance({ x: nextX, y: nextY }, { x, y });

        if (candidateDistance < bestDistance) {
            bestDistance = candidateDistance;
            bestMove = { x: nextX, y: nextY };
        }
    }

    if (!bestMove) {
        return;
    }

    mob.x = bestMove.x;
    mob.y = bestMove.y;
}

// Impede mobs de sobrepor uns aos outros durante a movimentacao.
function isMobPositionOccupied(x, y, ignoredMobId) {
    return Object.values(mobs).some((mob) => {
        if (mob.id === ignoredMobId || !mob.alive) return false;

        const dx = mob.x - x;
        const dy = mob.y - y;

        return Math.sqrt(dx * dx + dy * dy) < MOB_COLLISION_DISTANCE;
    });
}

// Aplica o dano do mob no jogador e verifica morte.
function attackPlayer(mob, player) {
    if (mob.attackTimer > 0) return;

    const rawDamage = mob.attackPower;
    const reducedDamage = Math.max(1, rawDamage - player.stats.defense);
    const isCritical = Math.random() < mob.criticalChance;
    const finalDamage = Math.floor(isCritical ? reducedDamage * mob.criticalMultiplier : reducedDamage);

    player.hp = Math.max(0, player.hp - finalDamage);
    mob.attackTimer = mob.attackCooldown;

    console.log(`[MOB ATTACK] ${mob.name} causou ${finalDamage} dano em ${player.nome}${isCritical ? " (critico)" : ""}`);

    if (player.hp <= 0) {
        markPlayerDead(player);
        console.log(`[PLAYER DOWN] ${player.nome} caiu em combate.`);
    }
}

// Processa um ataque do jogador contra um mob, incluindo mana, cooldown e recompensa.
export function attackMob(player, targetId, skillId = "fireball") {
    initializeMobs();

    const mob = mobs[targetId];

    if (!player) {
        return createCombatFailure("player_not_found");
    }

    if (player.hp <= 0 || player.dead) {
        return createCombatFailure("player_dead");
    }

    if (!mob) {
        return createCombatFailure("mob_not_found");
    }

    if (!mob.alive || mob.hp <= 0) {
        return createCombatFailure("mob_dead");
    }

    if (player.currentMap !== mob.currentMap) {
        return createCombatFailure("different_map");
    }

    const skill = getSkillDefinition(skillId);

    if (player.skillCooldowns[skill.id] > 0) {
        return createCombatFailure("cooldown", {
            skillId: skill.id,
            cooldown: player.skillCooldowns[skill.id]
        });
    }

    if (player.mana < skill.manaCost) {
        return createCombatFailure("not_enough_mana", {
            skillId: skill.id,
            mana: player.mana,
            manaCost: skill.manaCost
        });
    }

    const distance = getDistance(player, mob);

    if (distance > skill.range) {
        return createCombatFailure("out_of_range", { distance });
    }

    const rawDamage = player.attackPower + skill.power;
    const reducedDamage = Math.max(1, rawDamage - mob.defense);
    const isCritical = Math.random() < player.criticalChance + skill.criticalBonus;
    const finalDamage = Math.floor(isCritical ? reducedDamage * player.criticalMultiplier : reducedDamage);

    mob.hp = Math.max(0, mob.hp - finalDamage);
    mob.state = "hit";
    mob.targetPlayerId = player.id;
    player.mana = Math.max(0, player.mana - skill.manaCost);
    player.skillCooldowns[skill.id] = skill.cooldown;
    player.attackTimer = Math.max(player.attackTimer, Math.min(skill.cooldown, 0.35));

    const result = {
        success: true,
        tipo: "combatResult",
        attackerId: player.id,
        targetId: mob.id,
        skillId: skill.id,
        damage: finalDamage,
        critical: isCritical,
        targetHp: mob.hp,
        targetMaxHp: mob.maxHp,
        playerMana: player.mana,
        playerMaxMana: player.maxMana,
        cooldown: skill.cooldown,
        effect: skill.effect,
        mobType: mob.type,
        mobName: mob.name,
        killed: false,
        xpGained: 0,
        goldGained: 0
    };

    if (mob.hp <= 0) {
        mob.alive = false;
        mob.state = "dead";
        mob.targetPlayerId = null;
        mob.respawnTimer = MOB_RESPAWN_TIME;
        result.killed = true;
        result.xpGained = mob.xpReward;
        result.goldGained = mob.goldReward;
        result.drop = createMobDrop(mob);

        console.log(`[MOB DEAD] ${player.nome} derrotou ${mob.name}. +${mob.xpReward} XP +${mob.goldReward} gold`);
    }

    return result;
}

// Centraliza respostas de erro do combate em um formato consistente.
function createCombatFailure(reason, extra = {}) {
    return {
        tipo: "combatResult",
        success: false,
        reason,
        ...extra
    };
}

// Remove campos internos e prepara o estado do mob para envio ao cliente.
export function toPublicMobState(mob) {
    return {
        id: mob.id,
        type: mob.type,
        name: mob.name,
        level: mob.level,
        x: mob.x,
        y: mob.y,
        hp: mob.hp,
        maxHp: mob.maxHp,
        attackPower: mob.attackPower,
        defense: mob.defense,
        criticalChance: mob.criticalChance,
        state: mob.state,
        targetPlayerId: mob.targetPlayerId,
        alive: mob.alive,
        respawnTimer: mob.respawnTimer
    };
}
