import type { HeroId } from "@/game/types";

export type SkillPathId = "offense" | "defense";

export type SkillEffect =
  | { kind: "damage"; multiplier: number }
  | { kind: "cooldown"; multiplier: number }
  | { kind: "maxHealth"; amount: number }
  | { kind: "moveSpeed"; multiplier: number }
  | { kind: "dodgeCooldown"; multiplier: number }
  | { kind: "comboWindow"; multiplier: number };

export interface SkillNode {
  id: string;
  path: SkillPathId;
  name: string;
  description: string;
  levelRequired: number;
  effect: SkillEffect;
}

export interface SkillTree {
  offense: SkillNode[];
  defense: SkillNode[];
}

export interface BaseStats {
  basicDamage: number;
  abilityCooldown: number;
  maxHealth: number;
  moveSpeed: number;
  dodgeCooldown: number;
  comboWindow: number;
}

function node(
  heroId: HeroId,
  path: SkillPathId,
  index: number,
  name: string,
  description: string,
  levelRequired: number,
  effect: SkillEffect,
): SkillNode {
  return {
    id: `${heroId}-${path}-${index}`,
    path,
    name,
    description,
    levelRequired,
    effect,
  };
}

export const SKILL_TREES: Record<HeroId, SkillTree> = {
  speedster: {
    offense: [
      node(
        "speedster",
        "offense",
        1,
        "Blurred Strikes",
        "Basic attacks hit 15% harder.",
        2,
        {
          kind: "damage",
          multiplier: 1.15,
        },
      ),
      node(
        "speedster",
        "offense",
        2,
        "Afterimage Chain",
        "Ability cooldowns recharge 20% faster.",
        4,
        {
          kind: "cooldown",
          multiplier: 0.8,
        },
      ),
      node(
        "speedster",
        "offense",
        3,
        "Velocity Surge",
        "Combo window stretches 30% longer.",
        6,
        {
          kind: "comboWindow",
          multiplier: 1.3,
        },
      ),
    ],
    defense: [
      node("speedster", "defense", 1, "Feather Step", "Move 10% faster.", 2, {
        kind: "moveSpeed",
        multiplier: 1.1,
      }),
      node(
        "speedster",
        "defense",
        2,
        "Slipstream",
        "Dodge roll recharges 25% faster.",
        4,
        {
          kind: "dodgeCooldown",
          multiplier: 0.75,
        },
      ),
      node(
        "speedster",
        "defense",
        3,
        "Second Wind",
        "Gain 20 extra max health.",
        6,
        {
          kind: "maxHealth",
          amount: 20,
        },
      ),
    ],
  },
  tank: {
    offense: [
      node(
        "tank",
        "offense",
        1,
        "Heavy Fists",
        "Basic attacks hit 20% harder.",
        2,
        {
          kind: "damage",
          multiplier: 1.2,
        },
      ),
      node(
        "tank",
        "offense",
        2,
        "Momentum Slam",
        "Ability cooldowns recharge 15% faster.",
        4,
        {
          kind: "cooldown",
          multiplier: 0.85,
        },
      ),
      node(
        "tank",
        "offense",
        3,
        "Relentless",
        "Combo window stretches 25% longer.",
        6,
        {
          kind: "comboWindow",
          multiplier: 1.25,
        },
      ),
    ],
    defense: [
      node("tank", "defense", 1, "Iron Hide", "Gain 40 extra max health.", 2, {
        kind: "maxHealth",
        amount: 40,
      }),
      node(
        "tank",
        "defense",
        2,
        "Bulwark Plating",
        "Dodge roll recharges 20% faster.",
        4,
        {
          kind: "dodgeCooldown",
          multiplier: 0.8,
        },
      ),
      node("tank", "defense", 3, "Unstoppable", "Move 8% faster.", 6, {
        kind: "moveSpeed",
        multiplier: 1.08,
      }),
    ],
  },
  blaster: {
    offense: [
      node(
        "blaster",
        "offense",
        1,
        "Focused Beam",
        "Basic attacks hit 18% harder.",
        2,
        {
          kind: "damage",
          multiplier: 1.18,
        },
      ),
      node(
        "blaster",
        "offense",
        2,
        "Overcharge",
        "Ability cooldowns recharge 20% faster.",
        4,
        {
          kind: "cooldown",
          multiplier: 0.8,
        },
      ),
      node(
        "blaster",
        "offense",
        3,
        "Solar Chain",
        "Combo window stretches 30% longer.",
        6,
        {
          kind: "comboWindow",
          multiplier: 1.3,
        },
      ),
    ],
    defense: [
      node(
        "blaster",
        "defense",
        1,
        "Photon Shield",
        "Gain 25 extra max health.",
        2,
        {
          kind: "maxHealth",
          amount: 25,
        },
      ),
      node("blaster", "defense", 2, "Light Step", "Move 10% faster.", 4, {
        kind: "moveSpeed",
        multiplier: 1.1,
      }),
      node(
        "blaster",
        "defense",
        3,
        "Phase Roll",
        "Dodge roll recharges 25% faster.",
        6,
        {
          kind: "dodgeCooldown",
          multiplier: 0.75,
        },
      ),
    ],
  },
  tech: {
    offense: [
      node(
        "tech",
        "offense",
        1,
        "Calibrated Rounds",
        "Basic attacks hit 16% harder.",
        2,
        {
          kind: "damage",
          multiplier: 1.16,
        },
      ),
      node(
        "tech",
        "offense",
        2,
        "Turret Overclock",
        "Ability cooldowns recharge 22% faster.",
        4,
        {
          kind: "cooldown",
          multiplier: 0.78,
        },
      ),
      node(
        "tech",
        "offense",
        3,
        "Target Lock",
        "Combo window stretches 25% longer.",
        6,
        {
          kind: "comboWindow",
          multiplier: 1.25,
        },
      ),
    ],
    defense: [
      node("tech", "defense", 1, "Nano Weave", "Gain 30 extra max health.", 2, {
        kind: "maxHealth",
        amount: 30,
      }),
      node("tech", "defense", 2, "Servo Boost", "Move 9% faster.", 4, {
        kind: "moveSpeed",
        multiplier: 1.09,
      }),
      node(
        "tech",
        "defense",
        3,
        "Emergency Thrusters",
        "Dodge roll recharges 20% faster.",
        6,
        {
          kind: "dodgeCooldown",
          multiplier: 0.8,
        },
      ),
    ],
  },
  frostbite: {
    offense: [
      node(
        "frostbite",
        "offense",
        1,
        "Rime Edge",
        "Basic attacks hit 17% harder.",
        2,
        {
          kind: "damage",
          multiplier: 1.17,
        },
      ),
      node(
        "frostbite",
        "offense",
        2,
        "Deep Freeze",
        "Ability cooldowns recharge 20% faster.",
        4,
        {
          kind: "cooldown",
          multiplier: 0.8,
        },
      ),
      node(
        "frostbite",
        "offense",
        3,
        "Shatter Chain",
        "Combo window stretches 30% longer.",
        6,
        {
          kind: "comboWindow",
          multiplier: 1.3,
        },
      ),
    ],
    defense: [
      node(
        "frostbite",
        "defense",
        1,
        "Glacial Armor",
        "Gain 25 extra max health.",
        2,
        {
          kind: "maxHealth",
          amount: 25,
        },
      ),
      node("frostbite", "defense", 2, "Ice Skates", "Move 10% faster.", 4, {
        kind: "moveSpeed",
        multiplier: 1.1,
      }),
      node(
        "frostbite",
        "defense",
        3,
        "Frost Roll",
        "Dodge roll recharges 25% faster.",
        6,
        {
          kind: "dodgeCooldown",
          multiplier: 0.75,
        },
      ),
    ],
  },
  shade: {
    offense: [
      node(
        "shade",
        "offense",
        1,
        "Shadow Blades",
        "Basic attacks hit 18% harder.",
        2,
        {
          kind: "damage",
          multiplier: 1.18,
        },
      ),
      node(
        "shade",
        "offense",
        2,
        "Umbral Flow",
        "Ability cooldowns recharge 20% faster.",
        4,
        {
          kind: "cooldown",
          multiplier: 0.8,
        },
      ),
      node(
        "shade",
        "offense",
        3,
        "Nightfall Rhythm",
        "Combo window stretches 30% longer.",
        6,
        {
          kind: "comboWindow",
          multiplier: 1.3,
        },
      ),
    ],
    defense: [
      node(
        "shade",
        "defense",
        1,
        "Veil of Dusk",
        "Gain 20 extra max health.",
        2,
        {
          kind: "maxHealth",
          amount: 20,
        },
      ),
      node("shade", "defense", 2, "Silent Stride", "Move 12% faster.", 4, {
        kind: "moveSpeed",
        multiplier: 1.12,
      }),
      node(
        "shade",
        "defense",
        3,
        "Phantom Roll",
        "Dodge roll recharges 25% faster.",
        6,
        {
          kind: "dodgeCooldown",
          multiplier: 0.75,
        },
      ),
    ],
  },
};

export function getSkillTree(heroId: HeroId): SkillTree {
  return SKILL_TREES[heroId];
}

export function getSkillNode(heroId: HeroId, nodeId: string): SkillNode | null {
  const tree = SKILL_TREES[heroId];
  return (
    tree.offense.find((entry) => entry.id === nodeId) ??
    tree.defense.find((entry) => entry.id === nodeId) ??
    null
  );
}

export function skillNodeUnlocked(
  heroId: HeroId,
  nodeId: string,
  level: number,
): boolean {
  const found = getSkillNode(heroId, nodeId);
  return found !== null && level >= found.levelRequired;
}

export function applySkillEffects(
  heroId: HeroId,
  chosenNodeIds: string[],
  base: BaseStats,
): BaseStats {
  const result: BaseStats = { ...base };
  for (const nodeId of chosenNodeIds) {
    const found = getSkillNode(heroId, nodeId);
    if (!found) continue;
    const effect = found.effect;
    switch (effect.kind) {
      case "damage":
        result.basicDamage *= effect.multiplier;
        break;
      case "cooldown":
        result.abilityCooldown *= effect.multiplier;
        break;
      case "maxHealth":
        result.maxHealth += effect.amount;
        break;
      case "moveSpeed":
        result.moveSpeed *= effect.multiplier;
        break;
      case "dodgeCooldown":
        result.dodgeCooldown *= effect.multiplier;
        break;
      case "comboWindow":
        result.comboWindow *= effect.multiplier;
        break;
    }
  }
  return result;
}
