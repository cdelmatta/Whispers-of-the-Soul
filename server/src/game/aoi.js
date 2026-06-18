const AOI_RADIUS = 900;

// Calcula distancias sem raiz quadrada para deixar a checagem de visibilidade mais barata.
function getDistanceSquared(a, b) {
    const dx = a.x - b.x;
    const dy = a.y - b.y;

    return dx * dx + dy * dy;
}

// Filtra o estado do jogador para enviar apenas os campos relevantes ao cliente.
function toPublicPlayerState(player) {
    return {
        id: player.id,
        x: player.x,
        y: player.y,
        targetX: player.targetX,
        targetY: player.targetY,
        hp: player.hp,
        maxHp: player.maxHp,
        mana: Math.floor(player.mana),
        maxMana: player.maxMana,
        dead: player.dead,
        respawnTimer: player.respawnTimer,
        nome: player.nome,
        level: player.level,
        xp: player.xp,
        gold: player.gold,
        skillCooldowns: player.skillCooldowns,
        currentMap: player.currentMap
    };
}

// Retorna apenas jogadores que estao no mesmo mapa e dentro da area visivel do observador.
export function getPlayersInAreaOfInterest(viewerId, players) {
    const viewer = players[viewerId];

    if (!viewer) {
        return {};
    }

    const visiblePlayers = {};
    const maxDistanceSquared = AOI_RADIUS * AOI_RADIUS;

    Object.values(players).forEach((player) => {
        if (player.currentMap !== viewer.currentMap) {
            return;
        }

        if (player.id !== viewer.id && getDistanceSquared(viewer, player) > maxDistanceSquared) {
            return;
        }

        visiblePlayers[player.id] = toPublicPlayerState(player);
    });

    return visiblePlayers;
}

// Aplica a mesma regra de visibilidade para os mobs ativos.
export function getMobsInAreaOfInterest(viewerId, players, mobs) {
    const viewer = players[viewerId];

    if (!viewer) {
        return {};
    }

    const visibleMobs = {};
    const maxDistanceSquared = AOI_RADIUS * AOI_RADIUS;

    Object.values(mobs).forEach((mob) => {
        if (!mob.alive || mob.currentMap !== viewer.currentMap) {
            return;
        }

        if (getDistanceSquared(viewer, mob) > maxDistanceSquared) {
            return;
        }

        visibleMobs[mob.id] = mob;
    });

    return visibleMobs;
}

// Exibe apenas drops proximos para reduzir trafego e poluicao visual.
export function getDropsInAreaOfInterest(viewerId, players, drops) {
    const viewer = players[viewerId];

    if (!viewer) return {};

    const visibleDrops = {};
    const maxDistanceSquared = AOI_RADIUS * AOI_RADIUS;

    Object.values(drops).forEach((drop) => {
        if (getDistanceSquared(viewer, drop) <= maxDistanceSquared) {
            visibleDrops[drop.id] = drop;
        }
    });

    return visibleDrops;
}

// Exibe apenas baus que fazem sentido para o jogador naquele momento.
export function getChestsInAreaOfInterest(viewerId, players, chests) {
    const viewer = players[viewerId];

    if (!viewer) return {};

    const visibleChests = {};
    const maxDistanceSquared = AOI_RADIUS * AOI_RADIUS;

    Object.values(chests).forEach((chest) => {
        if (getDistanceSquared(viewer, chest) <= maxDistanceSquared) {
            visibleChests[chest.id] = chest;
        }
    });

    return visibleChests;
}

// NPCs tambem seguem a area de interesse para o cliente receber so o que esta perto.
export function getNpcsInAreaOfInterest(viewerId, players, npcs) {
    const viewer = players[viewerId];

    if (!viewer) return {};

    const visibleNpcs = {};
    const maxDistanceSquared = AOI_RADIUS * AOI_RADIUS;

    Object.values(npcs).forEach((npc) => {
        if (npc.currentMap !== viewer.currentMap) {
            return;
        }

        if (getDistanceSquared(viewer, npc) <= maxDistanceSquared) {
            visibleNpcs[npc.id] = npc;
        }
    });

    return visibleNpcs;
}

// Gera dados simples de depuracao para acompanhar o que o sistema de AOI esta mostrando.
export function getAoiDebugInfo(viewerId, players, mobs = {}) {
    return {
        radius: AOI_RADIUS,
        visiblePlayers: Object.keys(getPlayersInAreaOfInterest(viewerId, players)).length,
        visibleMobs: Object.keys(getMobsInAreaOfInterest(viewerId, players, mobs)).length
    };
}
