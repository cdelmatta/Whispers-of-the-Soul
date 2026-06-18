const BOSS_HUNT_QUEST_ID = "boss_hunt";

export const BOSS_HUNT_QUEST = {
    id: BOSS_HUNT_QUEST_ID,
    title: "Derrote o Eco do Rei Sepulto",
    description: "Amanda pediu que você encontre e derrote o boss que assombra as ruínas.",
    targetType: "boss_spawn",
    targetName: "Eco do Rei Sepulto",
    required: 1
};

export function ensureQuestState(player) {
    if (!player.quests) {
        player.quests = {};
    }

    return player.quests;
}

export function acceptQuest(player, questId = BOSS_HUNT_QUEST_ID) {
    if (!player) {
        return { success: false, tipo: "questUpdate", reason: "player_not_found" };
    }

    if (questId !== BOSS_HUNT_QUEST_ID) {
        return { success: false, tipo: "questUpdate", reason: "quest_not_found" };
    }

    const quests = ensureQuestState(player);

    if (!quests[BOSS_HUNT_QUEST_ID]) {
        quests[BOSS_HUNT_QUEST_ID] = {
            ...BOSS_HUNT_QUEST,
            current: 0,
            status: "active"
        };
    }

    return {
        success: true,
        tipo: "questUpdate",
        quest: quests[BOSS_HUNT_QUEST_ID]
    };
}

export function updateQuestOnMobKilled(player, combatResult) {
    if (!player || !combatResult?.killed) return null;

    const quests = ensureQuestState(player);
    const quest = quests[BOSS_HUNT_QUEST_ID];

    if (!quest || quest.status !== "active") return null;
    if (combatResult.mobType !== BOSS_HUNT_QUEST.targetType) return null;

    quest.current = Math.min(quest.required, quest.current + 1);

    if (quest.current >= quest.required) {
        quest.status = "completed";

        return {
            success: true,
            tipo: "questCompleted",
            quest
        };
    }

    return {
        success: true,
        tipo: "questUpdate",
        quest
    };
}
