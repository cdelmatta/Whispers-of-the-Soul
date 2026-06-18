// Catalogo de habilidades disponiveis para combate do jogador.
export const SKILLS = {
    basic_attack: {
        id: "basic_attack",
        slot: null,
        name: "Ataque Arcano",
        power: 6,
        manaCost: 0,
        range: 210,
        cooldown: 0.48,
        criticalBonus: 0,
        effect: "arcane_basic"
    },
    fireball: {
        id: "fireball",
        slot: 1,
        name: "Bola de Fogo",
        power: 18,
        manaCost: 12,
        range: 280,
        cooldown: 1.8,
        criticalBonus: 0.04,
        effect: "fireball"
    },
    ice_shard: {
        id: "ice_shard",
        slot: 2,
        name: "Estilhaço de Gelo",
        power: 13,
        manaCost: 10,
        range: 250,
        cooldown: 1.4,
        criticalBonus: 0.02,
        effect: "ice"
    },
    shadow_bolt: {
        id: "shadow_bolt",
        slot: 3,
        name: "Raio Sombrio",
        power: 24,
        manaCost: 18,
        range: 300,
        cooldown: 2.6,
        criticalBonus: 0.08,
        effect: "shadow"
    },
    soul_burst: {
        id: "soul_burst",
        slot: 4,
        name: "Explosão de Alma",
        power: 34,
        manaCost: 28,
        range: 180,
        cooldown: 5,
        criticalBonus: 0.12,
        effect: "soul"
    },
    arcane_mark: {
        id: "arcane_mark",
        slot: 5,
        name: "Marca Arcana",
        power: 9,
        manaCost: 8,
        range: 260,
        cooldown: 1.2,
        criticalBonus: 0.01,
        effect: "arcane"
    }
};

// Retorna a skill pedida ou cai no ataque basico como fallback seguro.
export function getSkillDefinition(skillId) {
    return SKILLS[skillId] ?? SKILLS.basic_attack;
}

// Organiza as skills por slot para facilitar o consumo pelo cliente.
export function getSkillsBySlot() {
    return Object.fromEntries(
        Object.values(SKILLS)
            .filter((skill) => skill.slot)
            .map((skill) => [skill.slot, skill])
    );
}
