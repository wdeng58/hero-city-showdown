import { HEROES } from "@/components/guide/data";
import type { BossId, HeroId, HeroKit, PowerUp, QuestDef } from "@/game/types";

const KITS: Record<HeroId, Omit<HeroKit, "id" | "name" | "role">> = {
  speedster: {
    maxHealth: 100,
    moveSpeed: 250,
    basicDamage: 14,
    basicRange: 62,
    basicCooldown: 0.22,
    ability1: { name: "Afterimage Dash", cooldown: 8, damage: 34, radius: 78 },
    ability2: { name: "Kinetic Slip", cooldown: 14, damage: 22, radius: 120 },
    ultimate: { name: "Overdrive", damage: 60, radius: 150 },
    ultimateChargeSeconds: 16,
    canFly: false,
  },
  tank: {
    maxHealth: 160,
    moveSpeed: 170,
    basicDamage: 20,
    basicRange: 70,
    basicCooldown: 0.42,
    ability1: { name: "Bulwark Stance", cooldown: 12, damage: 26, radius: 96 },
    ability2: { name: "Ground Slam", cooldown: 18, damage: 44, radius: 150 },
    ultimate: { name: "Fortress Protocol", damage: 70, radius: 190 },
    ultimateChargeSeconds: 18,
    canFly: true,
  },
  blaster: {
    maxHealth: 90,
    moveSpeed: 200,
    basicDamage: 16,
    basicRange: 340,
    basicCooldown: 0.34,
    ability1: { name: "Solar Flare", cooldown: 10, damage: 40, radius: 140 },
    ability2: { name: "Arc Lance", cooldown: 16, damage: 52, radius: 200 },
    ultimate: { name: "Orbital Barrage", damage: 80, radius: 220 },
    ultimateChargeSeconds: 17,
    canFly: false,
  },
  tech: {
    maxHealth: 110,
    moveSpeed: 210,
    basicDamage: 13,
    basicRange: 260,
    basicCooldown: 0.3,
    ability1: { name: "Deploy Turret", cooldown: 15, damage: 30, radius: 130 },
    ability2: { name: "System Hack", cooldown: 20, damage: 36, radius: 170 },
    ultimate: { name: "Grid Override", damage: 65, radius: 200 },
    ultimateChargeSeconds: 15,
    canFly: true,
  },
  frostbite: {
    maxHealth: 100,
    moveSpeed: 205,
    basicDamage: 12,
    basicRange: 300,
    basicCooldown: 0.32,
    ability1: { name: "Frost Nova", cooldown: 11, damage: 24, radius: 140 },
    ability2: { name: "Glacier Dash", cooldown: 9, damage: 20, radius: 70 },
    ultimate: { name: "Blizzard", damage: 18, radius: 170 },
    ultimateChargeSeconds: 17,
    canFly: false,
  },
  shade: {
    maxHealth: 95,
    moveSpeed: 235,
    basicDamage: 15,
    basicRange: 56,
    basicCooldown: 0.2,
    ability1: { name: "Shadow Step", cooldown: 7, damage: 22, radius: 360 },
    ability2: { name: "Vanish", cooldown: 13, damage: 0, radius: 0 },
    ultimate: { name: "Night Fall", damage: 55, radius: 420 },
    ultimateChargeSeconds: 16,
    canFly: false,
  },
};

export const HERO_KITS: HeroKit[] = HEROES.map((hero) => ({
  id: hero.id,
  name: hero.name,
  role: hero.role,
  ...KITS[hero.id],
}));

export function getKit(id: HeroId): HeroKit {
  const kit = HERO_KITS.find((entry) => entry.id === id);
  return kit ?? HERO_KITS[0];
}

export const POWER_UPS: Record<"damage" | "regen" | "cooldown", PowerUp> = {
  damage: {
    id: "damage",
    name: "Damage Boost",
    description: "+50% damage on every attack and ability.",
  },
  regen: {
    id: "regen",
    name: "Health Regen",
    description: "Regenerate 3 health per second for the rest of the run.",
  },
  cooldown: {
    id: "cooldown",
    name: "Shorter Cooldowns",
    description: "Abilities recharge 40% faster.",
  },
};

export const SIDE_QUESTS: QuestDef[] = [
  {
    id: "bank-heist",
    name: "Stop the bank heist",
    target: 5,
    powerUp: POWER_UPS.damage,
  },
  {
    id: "drones",
    name: "Destroy the drones",
    target: 3,
    powerUp: POWER_UPS.cooldown,
  },
  {
    id: "civilians",
    name: "Rescue the civilians",
    // One cage per civilian on the map (makeCivilians spawns 3), so the quest
    // target matches the number of cages the player must break to complete it.
    target: 3,
    powerUp: POWER_UPS.regen,
  },
];

export const BOSS_PHASE_LABELS: Record<1 | 2 | 3, string> = {
  1: "Phase 1 — Overcharge",
  2: "Phase 2 — Siege Mode",
  3: "Phase 3 — Last Stand",
};

export interface BossInfo {
  id: BossId;
  name: string;
  location: string;
  signature: string;
  minionName: string;
  maxHp: number;
}

/** Boss gauntlet order: Iron Kraken → Voltage → Dr. Dread. */
export const BOSS_LINEUP: BossInfo[] = [
  {
    id: "kraken",
    name: "Iron Kraken",
    location: "Harbor",
    signature: "Tentacle Slam",
    minionName: "Drone Crabs",
    maxHp: 600,
  },
  {
    id: "voltage",
    name: "Voltage",
    location: "Power Grid",
    signature: "Chain Lightning",
    minionName: "Spark Bots",
    maxHp: 700,
  },
  {
    id: "dread",
    name: "Dr. Dread",
    location: "Fortress",
    signature: "Three-Phase Siege",
    minionName: "Minions",
    maxHp: 1000,
  },
];

export function getBossInfo(id: BossId): BossInfo {
  return BOSS_LINEUP.find((entry) => entry.id === id) ?? BOSS_LINEUP[2];
}

/** Dodge roll tuning shared by every hero. */
export const DODGE = {
  duration: 0.35,
  invulnerability: 0.4,
  cooldown: 1.6,
  distance: 4,
} as const;

/** Combo counter tuning: window in seconds and damage tiers. */
export const COMBO = {
  window: 2.5,
  tiers: [
    { count: 5, multiplier: 1.25 },
    { count: 10, multiplier: 1.5 },
  ],
} as const;

/** Seconds between mid-run hero switches. */
export const SWITCH_COOLDOWN = 12;
