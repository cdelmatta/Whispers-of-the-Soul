const XP_CURVE_POWER = 1.1995;
const XP_CURVE_GROWTH = 1.0885;

// Calcula o XP necessario para o proximo nivel usando uma curva crescente.
export function getXpRequiredForNextLevel(level) {
    const safeLevel = Math.max(1, Math.floor(Number(level) || 1));

    if (safeLevel === 1) return 100;
    if (safeLevel === 2) return 250;
    if (safeLevel === 50) return 700000;

    const rawRequirement = 100 * Math.pow(safeLevel, XP_CURVE_POWER) * Math.pow(XP_CURVE_GROWTH, safeLevel - 1);

    if (rawRequirement < 1000) {
        return Math.round(rawRequirement / 10) * 10;
    }

    if (rawRequirement < 10000) {
        return Math.round(rawRequirement / 50) * 50;
    }

    return Math.round(rawRequirement / 1000) * 1000;
}

// Aplica ganho de XP, processa multiplos level ups e devolve o novo estado.
export function applyXpGain(level, currentXp, xpGained) {
    let nextLevel = Math.max(1, Math.floor(Number(level) || 1));
    let remainingXp = Math.max(0, Math.floor(Number(currentXp) || 0)) + Math.max(0, Math.floor(Number(xpGained) || 0));
    let xpRequired = getXpRequiredForNextLevel(nextLevel);
    const oldLevel = nextLevel;

    while (remainingXp >= xpRequired) {
        remainingXp -= xpRequired;
        nextLevel += 1;
        xpRequired = getXpRequiredForNextLevel(nextLevel);
    }

    return {
        oldLevel,
        level: nextLevel,
        xp: remainingXp,
        xpToNextLevel: xpRequired,
        leveledUp: nextLevel > oldLevel,
        levelsGained: nextLevel - oldLevel
    };
}
