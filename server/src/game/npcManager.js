import { getPlayerSpawnPoint } from "./dungeonData.js";

const DEFAULT_MAP = "dead_forest";
const npcs = {};

// Texto introdutorio usado no primeiro NPC do jogo.
const WELCOME_DIALOGUE = [
    "Bem-vindo a Whispers of the Soul, viajante. Você chegou a um mundo que esqueceu como amanhecer.",
    "Meu nome é Amanda. Eu guardo estas cinzas desde que os sinos das ruínas pararam de tocar.",
    "Dizem que a alma do mundo foi partida em fragmentos. Alguns brilham em baús antigos; outros estão presos em criaturas vazias.",
    "Use o botão direito do mouse para andar. Use o botão esquerdo para falar, atacar, abrir baús e pegar itens no chão.",
    "Aperte I para abrir seu inventário. Ali você guarda poções, materiais, armas e lembranças que ainda podem ter valor.",
    "As teclas 1 a 9 despertam seus poderes. Como mago, você pode moldar fogo, gelo, sombra e alma contra os inimigos.",
    "Existe um eco antigo nas ruínas: o Eco do Rei Sepulto. Enquanto ele existir, este lugar nunca terá silêncio.",
    "Esta é sua primeira missão: encontre o Eco do Rei Sepulto e derrote-o. Eu sentirei quando o sussurro dele se apagar."
];

// Cria NPCs fixos do mapa e posiciona o guia perto do spawn do jogador.
export function initializeNpcs() {
    if (Object.keys(npcs).length > 0) return;

    const spawn = getPlayerSpawnPoint();

    npcs.welcome_guide = {
        id: "welcome_guide",
        name: "Amanda",
        role: "Guardiã das Cinzas",
        x: spawn.x + 88,
        y: spawn.y + 28,
        currentMap: DEFAULT_MAP,
        questId: "boss_hunt",
        dialogue: WELCOME_DIALOGUE
    };

    console.log(`[NPCS] NPCs criados: ${Object.keys(npcs).length}`);
}

// Exponde o conjunto de NPCs ativos.
export function getNpcs() {
    initializeNpcs();
    return npcs;
}

// Filtra o estado do NPC para o formato consumido pelo cliente.
export function toPublicNpcState(npc) {
    return {
        id: npc.id,
        name: npc.name,
        role: npc.role,
        x: npc.x,
        y: npc.y,
        currentMap: npc.currentMap,
        questId: npc.questId,
        dialogue: npc.dialogue
    };
}
