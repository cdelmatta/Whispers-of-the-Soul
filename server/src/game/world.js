import { getPlayers, updatePlayers } from "./playerManager.js";
import { getAoiDebugInfo, getChestsInAreaOfInterest, getDropsInAreaOfInterest, getMobsInAreaOfInterest, getNpcsInAreaOfInterest, getPlayersInAreaOfInterest } from "./aoi.js";
import { getMobs, toPublicMobState, updateMobs } from "./mobManager.js";
import { getChests, getDrops, toPublicChestState, toPublicDropState } from "./lootManager.js";
import { getNpcs, toPublicNpcState } from "./npcManager.js";

// Guarda o horario do ultimo tick para calcular deltaTime entre atualizacoes.
let lastUpdateTime = Date.now();

// Avanca a simulacao do mundo e repassa o tempo decorrido para jogadores e mobs.
export function updateWorld() {
    const now = Date.now();
    const deltaTime = (now - lastUpdateTime) / 1000;

    lastUpdateTime = now;

    updatePlayers(deltaTime);
    updateMobs(deltaTime, getPlayers());
}

// Estado bruto do mundo inteiro, util para depuracao.
export function getWorldState() {
    return {
        tipo: "worldState",
        players: getPlayers()
    };
}

// Monta um snapshot filtrado pelo AOI do jogador para economizar trafego.
export function getWorldStateForPlayer(playerId) {
    const players = getPlayers();
    const mobs = getMobs();
    const drops = getDrops();
    const chests = getChests();
    const npcs = getNpcs();
    const visibleMobs = getMobsInAreaOfInterest(playerId, players, mobs);
    const visibleDrops = getDropsInAreaOfInterest(playerId, players, drops);
    const visibleChests = getChestsInAreaOfInterest(playerId, players, chests);
    const visibleNpcs = getNpcsInAreaOfInterest(playerId, players, npcs);

    return {
        tipo: "worldState",
        players: getPlayersInAreaOfInterest(playerId, players),
        mobs: Object.fromEntries(
            Object.entries(visibleMobs).map(([mobId, mob]) => [mobId, toPublicMobState(mob)])
        ),
        drops: Object.fromEntries(
            Object.entries(visibleDrops).map(([dropId, drop]) => [dropId, toPublicDropState(drop)])
        ),
        chests: Object.fromEntries(
            Object.entries(visibleChests).map(([chestId, chest]) => [chestId, toPublicChestState(chest)])
        ),
        npcs: Object.fromEntries(
            Object.entries(visibleNpcs).map(([npcId, npc]) => [npcId, toPublicNpcState(npc)])
        ),
        aoi: getAoiDebugInfo(playerId, players, mobs)
    };
}
