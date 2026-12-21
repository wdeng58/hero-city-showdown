import {
  findOpenGroundGuaranteed,
  resolveBuildingCollision,
} from "@/game/collision";
import { createHazards, stepHazards } from "@/game/hazards";
import {
  BOSS_PHASE_LABELS,
  COMBO,
  DODGE,
  SIDE_QUESTS,
  getBossInfo,
  getKit,
} from "@/game/heroes";
import {
  addXp,
  loadProgress,
  partnerHeroFor,
  saveProgress,
  unlockPowerUp,
  xpForLevel,
} from "@/game/progress";
import { applySkillEffects } from "@/game/skillTree";
import type {
  AttackAnim,
  AttackAnimKind,
  Boss,
  BossId,
  Civilian,
  Effect,
  Enemy,
  EnemyKind,
  HeroId,
  HeroKit,
  HudState,
  MinionRole,
  Player,
  PowerUpId,
  Projectile,
  World,
} from "@/game/types";

export const WORLD_WIDTH = 1280;
export const WORLD_HEIGHT = 720;
const WAVE_TOTALS = [5, 8, 10];
const BOSS_MAX_HP = 1000;
const BOSS_SUMMON_CAP = 5;
const BOSS_PHASE_THRESHOLDS: [number, number] = [0.66, 0.33];
/** Minimum distance from the player at which a new enemy may spawn. */
const SAFE_SPAWN_DISTANCE = 300;
const SPAWN_MARGIN = 48;
/**
 * Seconds of invulnerability after the player takes a hit. Contact damage is
 * gated by this cooldown (not applied every frame), so a swarm cannot drain
 * the hero instantly.
 */
const PLAYER_HIT_COOLDOWN = 1.1;
/**
 * Seconds of spawn invulnerability at the start of a run so a player can stand
 * still and read the controls before the first minions can land a hit. Wave-1
 * minions spawn at the arena edge and close at ~44 px/s, so they reach the hero
 * right as a short window ends; the window must outlast that approach plus the
 * time needed to read the HUD, toggle flight (R) and switch to first person (P).
 * 24s keeps a stationary hero alive well past 20s of real time.
 */
const SPAWN_INVULN = 24;
/**
 * Extra grace after the spawn window ends: the first contact hit is delayed by
 * this much so the hero is not dropped the instant the window lapses. Applied
 * once at run start only; later waves keep their full difficulty.
 */
const SPAWN_GRACE = 2;
/**
 * Early-wave pacing: the first wave spawns slower and its minions are slower
 * and hit softer, so a stationary hero survives noticeably longer while the
 * player learns the controls. Later waves keep the full difficulty.
 */
const WAVE1_SPAWN_INTERVAL = 0.9;
const WAVE1_SPEED_FACTOR = 0.55;
const WAVE1_DAMAGE_FACTOR = 0.4;
/** Seconds the "cannot fly" notice stays on screen after pressing R. */
const FLIGHT_NOTICE_DURATION = 2.5;
/**
 * Difficulty tuning: minions and bosses are tougher than the original build.
 * Every enemy damage value is multiplied by ENEMY_DAMAGE_MULTIPLIER (3x) and
 * every enemy movement speed by ENEMY_SPEED_MULTIPLIER (2x). Apply each
 * multiplier exactly once at the point of use so it is never double-applied.
 */
const ENEMY_DAMAGE_MULTIPLIER = 3;
const ENEMY_SPEED_MULTIPLIER = 2;
/**
 * Voltage-only balance: its chain-lightning damage is halved and its drift
 * speed is 80% of the shared multipliers. Applied only inside updateVoltage so
 * every other boss and minion keeps the full shared multipliers.
 */
const VOLTAGE_DAMAGE_FACTOR = 0.5;
const VOLTAGE_SPEED_FACTOR = 0.8;
/** Enemy contact damage per hit, scaled down from the 2D build for the 3D arena. */
const MINION_CONTACT_DAMAGE = 3;
const DRONE_CONTACT_DAMAGE = 2;
/**
 * Seconds an attack input stays buffered after a tap/click. A quick J press or
 * canvas click that lands while the basic attack is still cooling down fires
 * on the first frame the cooldown clears instead of being dropped.
 */
const ATTACK_BUFFER = 0.18;
/** Enemy chase speed (world px/s). Kept below hero move speed so the player can kite. */
const MINION_BASE_SPEED = 40;
const MINION_WAVE_SPEED = 3;
const DRONE_SPEED = 52; /**
 * Collision radius (world px) used to keep civilians clear of buildings. They
 * are smaller than the hero, so a tighter radius lets them stand on sidewalks
 * without clipping into facades.
 */
const CIVILIAN_RADIUS = 11;

/**
 * Rescue-cage tuning. Each rescue civilian is held in a cage that takes a few
 * basic-attack punches to break; the final hit frees the civilian and counts
 * toward the rescue side quest.
 */
const CAGE_MAX_HP = 3;
/**
 * Collision radius (world px) of the cage, used for hit detection. Kept a bit
 * larger than the rendered bars so a punch that visually lands on the cage
 * always registers, and so the cage is hittable from normal melee reach.
 */
const CAGE_RADIUS = 26;

/**
 * Minion archetypes. Every minion spawn cycles charger → blaster → brute so all
 * three appear within the first wave. Each role overrides the base minion stats
 * and adds its own move set (see updateEnemies / updateProjectiles).
 */
const MINION_ROLE_CYCLE: MinionRole[] = ["charger", "blaster", "brute"];
/** Per-role stat overrides applied on top of the base minion stats. */
const MINION_ROLE_STATS: Record<
  MinionRole,
  { hp: number; speed: number; radius: number; damage: number }
> = {
  // Fast melee that closes in and dashes.
  charger: { hp: 24, speed: 1.35, radius: 14, damage: 1.15 },
  // Ranged skirmisher that keeps its distance and shoots.
  blaster: { hp: 22, speed: 1.0, radius: 14, damage: 0.85 },
  // Slow, tough shield-bearer that blocks frontal hits.
  brute: { hp: 64, speed: 0.7, radius: 19, damage: 1.3 },
};
/** Charger dash tuning (seconds / world px per second). */
const CHARGER_DASH_RANGE = 190;
const CHARGER_WINDUP = 0.45;
const CHARGER_DASH_SPEED = 420;
const CHARGER_DASH_DURATION = 0.32;
const CHARGER_DASH_COOLDOWN = 2.4;
/** Blaster firing tuning. */
const BLASTER_PREFERRED_RANGE = 240;
const BLASTER_RANGE_BAND = 40;
const BLASTER_FIRE_COOLDOWN = 1.9;
const BLASTER_SHOT_SPEED = 300;
const BLASTER_SHOT_DAMAGE = 4;
/** Brute shield tuning. */
const BRUTE_SHIELD_ARC = Math.PI * 0.55;
const BRUTE_SHIELD_BREAK = 2.5;
/**
 * Frontal hits are reduced but never nullified: a head-on fight still chips the
 * brute down in reasonable time, while a flank hit deals full damage and breaks
 * the shield for a follow-up window.
 */
const BRUTE_BLOCKED_DAMAGE_FACTOR = 0.5;

function rand(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(ax - bx, ay - by);
}

/** Shortest distance from point (px,py) to the segment (ax,ay)-(bx,by). */
function segmentPointDistance(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  px: number,
  py: number,
): number {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - ax, py - ay);
  const t = clamp(((px - ax) * dx + (py - ay) * dy) / lenSq, 0, 1);
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function makePlayer(hero: HeroKit): Player {
  return {
    x: WORLD_WIDTH / 2,
    y: WORLD_HEIGHT / 2,
    z: 0,
    radius: 16,
    hp: hero.maxHealth,
    maxHp: hero.maxHealth,
    facing: { x: 1, y: 0 },
    invuln: SPAWN_INVULN,
    hitFlash: 0,
    basicTimer: 0,
    ability1Timer: 0,
    ability2Timer: 0,
    ultimateCharge: 0,
    ultimateActive: 0,
    shield: 0,
    moving: false,
    animTime: 0,
    attackAnim: null,
    invisible: 0,
    ambush: false,
    backstab: 0,
    blizzard: null,
    flying: false,
    flightNotice: 0,
    dodgeCooldown: 0,
    dodgeTimer: 0,
    invulnTimer: 0,
  };
}

function setAnim(
  target: { attackAnim: AttackAnim | null },
  kind: AttackAnimKind,
  dur: number,
): void {
  target.attackAnim = { kind, t: dur, dur };
}

function tickAnim(target: { attackAnim: AttackAnim | null }, dt: number): void {
  const anim = target.attackAnim;
  if (!anim) return;
  anim.t -= dt;
  if (anim.t <= 0) target.attackAnim = null;
}

function makeCivilians(): Civilian[] {
  // Desired spawn points spread across the map. Each is snapped to the nearest
  // open ground and then verified against every building footprint; if the
  // nearest point is still inside a building the guaranteed grid scan picks a
  // deterministic open cell, so a civilian never starts inside a footprint.
  const spawns: { id: number; x: number; y: number }[] = [
    { id: 1, x: 160, y: 150 },
    { id: 2, x: WORLD_WIDTH - 170, y: WORLD_HEIGHT - 150 },
    { id: 3, x: WORLD_WIDTH - 190, y: 160 },
  ];
  return spawns.map((spawn) => {
    // Reserve the cage's own radius (not just the civilian's) so the bars never
    // clip into a facade and the cage stays reachable from open street.
    const open = findOpenGroundGuaranteed(spawn.x, spawn.y, CAGE_RADIUS);
    return {
      id: spawn.id,
      x: open.x,
      y: open.y,
      rescued: false,
      cageHp: CAGE_MAX_HP,
      cageMaxHp: CAGE_MAX_HP,
      cageBroken: false,
    };
  });
}

/** Skill-derived tuning that is not part of `HeroKit`. */
interface SkillStats {
  dodgeCooldown: number;
  comboWindow: number;
}

const skillStats = new WeakMap<World, SkillStats>();

/**
 * Running count of minions spawned in a world, used to cycle minion roles
 * deterministically (charger → blaster → brute). Kept off the World type so the
 * shared type contract stays untouched.
 */
const minionSpawnCounts = new WeakMap<World, number>();

function minionSpawnCount(world: World): number {
  return minionSpawnCounts.get(world) ?? 0;
}

function bumpMinionSpawnCount(world: World): void {
  minionSpawnCounts.set(world, minionSpawnCount(world) + 1);
}

function skillStatsFor(world: World): SkillStats {
  return (
    skillStats.get(world) ?? {
      dodgeCooldown: DODGE.cooldown,
      comboWindow: COMBO.window,
    }
  );
}

/** Recompute the world's hero kit and skill stats from saved progress. */
export function refreshHeroStats(world: World, heroId: HeroId): void {
  const baseKit = getKit(heroId);
  const chosen = world.progress.heroes[heroId]?.chosenSkills ?? [];
  const stats = applySkillEffects(heroId, chosen, {
    basicDamage: baseKit.basicDamage,
    abilityCooldown: 1,
    maxHealth: baseKit.maxHealth,
    moveSpeed: baseKit.moveSpeed,
    dodgeCooldown: DODGE.cooldown,
    comboWindow: COMBO.window,
  });
  const cooldownScale = stats.abilityCooldown;
  world.hero = {
    ...baseKit,
    basicDamage: stats.basicDamage,
    maxHealth: stats.maxHealth,
    moveSpeed: stats.moveSpeed,
    ability1: {
      ...baseKit.ability1,
      cooldown: baseKit.ability1.cooldown * cooldownScale,
    },
    ability2: {
      ...baseKit.ability2,
      cooldown: baseKit.ability2.cooldown * cooldownScale,
    },
  };
  skillStats.set(world, {
    dodgeCooldown: stats.dodgeCooldown,
    comboWindow: stats.comboWindow,
  });
}

export function createWorld(hero: HeroKit): World {
  const progress = loadProgress();
  // A run always has two heroes so F can switch mid-run: fall back to a
  // different roster hero when the saved partner is missing or equals the
  // primary.
  const savedSecond = progress.secondHero;
  const secondHero: HeroId =
    savedSecond && savedSecond !== hero.id
      ? savedSecond
      : partnerHeroFor(hero.id);
  const world: World = {
    width: WORLD_WIDTH,
    height: WORLD_HEIGHT,
    hero,
    player: makePlayer(hero),
    enemies: [],
    civilians: makeCivilians(),
    projectiles: [],
    effects: [],
    boss: null,
    wave: 1,
    totalWaves: WAVE_TOTALS.length,
    waveSpawned: 0,
    waveTotal: WAVE_TOTALS[0],
    spawnTimer: 0.4,
    questProgress: { "bank-heist": 0, drones: 0, civilians: 0 },
    powerUps: [],
    toasts: [],
    status: "playing",
    time: 0,
    nextId: 1,
    nextToastId: 1,
    bossUnlocked: false,
    bossDefeated: false,
    combo: { count: 0, timer: 0, tier: 0 },
    damageNumbers: [],
    hazards: createHazards(),
    progress,
    secondHero,
    switchCooldown: 0,
    runStartTime: 0,
    mode: "campaign",
  };
  refreshHeroStats(world, hero.id);
  world.player.maxHp = world.hero.maxHealth;
  world.player.hp = world.hero.maxHealth;
  // Opening grace: the spawn window plus a short buffer so the first contact
  // hit cannot land the instant invulnerability lapses. Only the run start is
  // affected; later waves keep their full difficulty.
  world.player.invuln = SPAWN_INVULN + SPAWN_GRACE;
  return world;
}

const ENEMY_STATS: Record<
  EnemyKind,
  { hp: number; speed: number; radius: number; damage: number }
> = {
  minion: {
    hp: 26,
    speed: MINION_BASE_SPEED * ENEMY_SPEED_MULTIPLIER,
    radius: 15,
    damage: MINION_CONTACT_DAMAGE * ENEMY_DAMAGE_MULTIPLIER,
  },
  drone: {
    hp: 34,
    speed: DRONE_SPEED * ENEMY_SPEED_MULTIPLIER,
    radius: 13,
    damage: DRONE_CONTACT_DAMAGE * ENEMY_DAMAGE_MULTIPLIER,
  },
  crab: {
    hp: 16,
    speed: 48 * ENEMY_SPEED_MULTIPLIER,
    radius: 11,
    damage: 2 * ENEMY_DAMAGE_MULTIPLIER,
  },
  sparkbot: {
    hp: 12,
    speed: 92 * ENEMY_SPEED_MULTIPLIER,
    radius: 10,
    damage: 6 * ENEMY_DAMAGE_MULTIPLIER,
  },
};

function spawnEnemy(
  world: World,
  kind: EnemyKind,
  near?: { x: number; y: number },
): void {
  const player = world.player;
  const margin = SPAWN_MARGIN;
  let x = 0;
  let y = 0;
  // Try the arena edge first, then fall back to any point far enough away.
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const edge = Math.floor(rand(0, 4));
    if (edge === 0) {
      x = rand(margin, world.width - margin);
      y = margin;
    } else if (edge === 1) {
      x = world.width - margin;
      y = rand(margin, world.height - margin);
    } else if (edge === 2) {
      x = rand(margin, world.width - margin);
      y = world.height - margin;
    } else {
      x = margin;
      y = rand(margin, world.height - margin);
    }
    if (dist(x, y, player.x, player.y) >= SAFE_SPAWN_DISTANCE) break;
  }
  if (near) {
    const angle = rand(0, Math.PI * 2);
    x = clamp(near.x + Math.cos(angle) * 70, margin, world.width - margin);
    y = clamp(near.y + Math.sin(angle) * 70, margin, world.height - margin);
  } else if (dist(x, y, player.x, player.y) < SAFE_SPAWN_DISTANCE) {
    const angle = rand(0, Math.PI * 2);
    x = clamp(
      player.x + Math.cos(angle) * SAFE_SPAWN_DISTANCE,
      margin,
      world.width - margin,
    );
    y = clamp(
      player.y + Math.sin(angle) * SAFE_SPAWN_DISTANCE,
      margin,
      world.height - margin,
    );
  }
  const stats = ENEMY_STATS[kind];
  const wave1 = world.wave <= 1;
  // Minions cycle through the three archetypes so every role appears early.
  const minionRole: MinionRole | undefined =
    kind === "minion"
      ? MINION_ROLE_CYCLE[minionSpawnCount(world) % MINION_ROLE_CYCLE.length]
      : undefined;
  if (kind === "minion") bumpMinionSpawnCount(world);
  const role = minionRole ? MINION_ROLE_STATS[minionRole] : null;
  const hp = role ? role.hp : stats.hp;
  const radius = role ? role.radius : stats.radius;
  const baseSpeed = role ? stats.speed * role.speed : stats.speed;
  const baseDamage = role ? stats.damage * role.damage : stats.damage;
  world.enemies.push({
    id: world.nextId++,
    kind,
    x,
    y,
    hp,
    maxHp: hp,
    speed:
      (kind === "minion"
        ? baseSpeed + world.wave * MINION_WAVE_SPEED * ENEMY_SPEED_MULTIPLIER
        : baseSpeed) * (wave1 ? WAVE1_SPEED_FACTOR : 1),
    radius,
    damage: baseDamage * (wave1 ? WAVE1_DAMAGE_FACTOR : 1),
    slow: 0,
    frozen: 0,
    hitFlash: 0,
    wobble: rand(0, Math.PI * 2),
    facing: 0,
    animTime: rand(0, 10),
    attackAnim: null,
    minionRole,
    attackCooldown: minionRole === "blaster" ? rand(0.6, 1.4) : 0,
    dashTimer: 0,
    dashCooldown: minionRole === "charger" ? rand(0.8, 1.6) : 0,
    shielded: minionRole === "brute",
    shieldBreakTimer: 0,
    facingAngle: 0,
  });
}

function addEffect(
  world: World,
  kind: Effect["kind"],
  x: number,
  y: number,
  radius: number,
  color: string,
  life = 0.35,
): void {
  world.effects.push({
    id: world.nextId++,
    kind,
    x,
    y,
    radius,
    life,
    maxLife: life,
    color,
  });
}

function pushToast(world: World, title: string, detail: string): void {
  world.toasts.push({ id: world.nextToastId++, title, detail });
  if (world.toasts.length > 3) world.toasts.shift();
}

function damageMultiplier(world: World): number {
  return world.powerUps.includes("damage") ? 1.5 : 1;
}

function cooldownMultiplier(world: World): number {
  return world.powerUps.includes("cooldown") ? 0.6 : 1;
}

/** Combo tier multiplier: 1x, 1.25x at 5 hits, 1.5x at 10 hits. */
function comboTierMultiplier(tier: number): number {
  if (tier >= 2) return COMBO.tiers[1].multiplier;
  if (tier >= 1) return COMBO.tiers[0].multiplier;
  return 1;
}

/** Total damage scale applied to every player hit: power-up × combo tier. */
function playerDamageScale(world: World): number {
  return damageMultiplier(world) * comboTierMultiplier(world.combo.tier);
}

/** Register a landed hit: bump the combo counter and refresh its window. */
function registerComboHit(world: World): void {
  const combo = world.combo;
  combo.count += 1;
  combo.timer = skillStatsFor(world).comboWindow;
  if (combo.count >= COMBO.tiers[1].count) combo.tier = 2;
  else if (combo.count >= COMBO.tiers[0].count) combo.tier = 1;
  else combo.tier = 0;
}

/** Advance the combo window each frame; reset when it lapses. */
function updateCombo(world: World, dt: number): void {
  const combo = world.combo;
  if (combo.count <= 0) return;
  combo.timer = Math.max(0, combo.timer - dt);
  if (combo.timer <= 0) {
    combo.count = 0;
    combo.tier = 0;
  }
}

/** Push a floating damage number at a hit location. */
function addDamageNumber(
  world: World,
  x: number,
  y: number,
  amount: number,
  crit: boolean,
): void {
  world.damageNumbers.push({
    id: world.nextId++,
    x,
    y,
    amount: Math.max(1, Math.round(amount)),
    age: 0,
    crit,
  });
  if (world.damageNumbers.length > 24) world.damageNumbers.shift();
}

/**
 * Apply one basic-attack hit to an intact rescue cage. Each hit chips the cage
 * by exactly one point and shows a damage number; the final hit breaks it,
 * frees the civilian and advances the rescue quest. Already-broken cages are
 * ignored, so a cage can never double-count quest progress. The hit count is
 * independent of the attack's damage value, so every hero (melee or ranged)
 * breaks a cage in exactly CAGE_MAX_HP hits.
 */
function hitCage(world: World, civ: Civilian, amount: number): void {
  if (civ.cageBroken || civ.rescued) return;
  const hp = civ.cageHp ?? CAGE_MAX_HP;
  const nextHp = Math.max(0, hp - 1);
  civ.cageHp = nextHp;
  addDamageNumber(world, civ.x, civ.y, amount, world.combo.tier > 0);
  addEffect(world, "hit", civ.x, civ.y, CAGE_RADIUS, "oklch(0.72 0.19 55)");
  if (nextHp > 0) return;
  civ.cageBroken = true;
  civ.rescued = true;
  world.questProgress.civilians = Math.min(
    SIDE_QUESTS[2].target,
    world.questProgress.civilians + 1,
  );
  addEffect(world, "burst", civ.x, civ.y, 34, "oklch(0.82 0.22 138)");
  checkQuests(world);
}

/**
 * Damage every intact rescue cage within `radius` of (x, y) by one hit. Shared
 * by the melee sweep and the ranged basic attack so a cage in reach is always
 * hittable regardless of hero. Returns true when at least one cage was hit.
 */
function hitCagesInRadius(
  world: World,
  x: number,
  y: number,
  radius: number,
  amount: number,
): boolean {
  let landed = false;
  for (const civ of world.civilians) {
    if (civ.cageBroken || civ.rescued) continue;
    if (dist(x, y, civ.x, civ.y) <= radius + CAGE_RADIUS) {
      hitCage(world, civ, amount);
      landed = true;
    }
  }
  return landed;
}

/** Age out floating damage numbers. */
function updateDamageNumbers(world: World, dt: number): void {
  for (const number of world.damageNumbers) number.age += dt;
  world.damageNumbers = world.damageNumbers.filter((number) => number.age < 1);
}

/** XP awarded for defeating each enemy kind. */
const ENEMY_XP: Record<EnemyKind, number> = {
  minion: 20,
  drone: 25,
  crab: 30,
  sparkbot: 35,
};

/** Award XP for a kill, persist it, and toast any level-ups. */
function awardXp(world: World, kind: EnemyKind): void {
  const heroId = world.hero.id;
  const before = world.progress.heroes[heroId]?.level ?? 1;
  const result = addXp(world.progress, heroId, ENEMY_XP[kind]);
  world.progress = result.progress;
  if (result.levelsGained > 0) {
    const level = world.progress.heroes[heroId].level;
    pushToast(
      world,
      `Level up — ${world.hero.name} reached level ${level}`,
      `Skill point earned (${before} → ${level}).`,
    );
  }
  saveProgress(world.progress);
}

function killEnemy(world: World, enemy: Enemy): void {
  world.enemies = world.enemies.filter((entry) => entry.id !== enemy.id);
  addEffect(world, "burst", enemy.x, enemy.y, 26, "oklch(0.82 0.22 138)");
  awardXp(world, enemy.kind);
  if (enemy.kind === "crab" || enemy.kind === "sparkbot") return;
  if (enemy.kind === "minion") {
    world.questProgress["bank-heist"] = Math.min(
      SIDE_QUESTS[0].target,
      world.questProgress["bank-heist"] + 1,
    );
  } else {
    world.questProgress.drones = Math.min(
      SIDE_QUESTS[1].target,
      world.questProgress.drones + 1,
    );
  }
  checkQuests(world);
}

function checkQuests(world: World): void {
  for (const quest of SIDE_QUESTS) {
    const progress = world.questProgress[quest.id];
    if (
      progress >= quest.target &&
      !world.powerUps.includes(quest.powerUp.id)
    ) {
      world.powerUps.push(quest.powerUp.id);
      world.progress = unlockPowerUp(world.progress, quest.powerUp.id);
      saveProgress(world.progress);
      pushToast(
        world,
        `Side quest complete: ${quest.name}`,
        `Power-up earned: ${quest.powerUp.name}`,
      );
    }
  }
  const allDone = SIDE_QUESTS.every(
    (quest) => world.questProgress[quest.id] >= quest.target,
  );
  if (allDone && !world.bossUnlocked) {
    world.bossUnlocked = true;
    pushToast(
      world,
      "Bosses unlocked",
      "Iron Kraken waits at the harbor. Challenge when ready.",
    );
  }
}

/**
 * Brute shield: a hit is blocked when it lands within the frontal arc of the
 * brute's facing (the direction it is looking toward the player). A blocked hit
 * deals heavily reduced damage and shows a "Blocked" number; a flank/behind hit
 * deals full damage and briefly breaks the shield so follow-ups land cleanly.
 * Returns the damage actually applied.
 */
function applyEnemyHit(
  world: World,
  enemy: Enemy,
  amount: number,
  fromX: number,
  fromY: number,
): number {
  if (enemy.minionRole === "brute" && enemy.shielded) {
    const facing = enemy.facingAngle ?? enemy.facing;
    const toHit = Math.atan2(fromY - enemy.y, fromX - enemy.x);
    let delta = Math.abs(toHit - facing);
    if (delta > Math.PI) delta = Math.PI * 2 - delta;
    if (delta <= BRUTE_SHIELD_ARC / 2) {
      const blocked = amount * BRUTE_BLOCKED_DAMAGE_FACTOR;
      enemy.hp -= blocked;
      enemy.hitFlash = 0.15;
      addDamageNumber(world, enemy.x, enemy.y, blocked, false);
      addEffect(
        world,
        "hit",
        enemy.x,
        enemy.y,
        enemy.radius + 6,
        "oklch(0.8 0.02 250)",
      );
      if (enemy.hp <= 0) killEnemy(world, enemy);
      return blocked;
    }
    // Flank/behind: full damage and the shield drops for a moment.
    enemy.shielded = false;
    enemy.shieldBreakTimer = BRUTE_SHIELD_BREAK;
  }
  enemy.hp -= amount;
  enemy.hitFlash = 0.15;
  addDamageNumber(world, enemy.x, enemy.y, amount, world.combo.tier > 0);
  if (enemy.hp <= 0) killEnemy(world, enemy);
  return amount;
}

function damageEnemiesInRadius(
  world: World,
  x: number,
  y: number,
  radius: number,
  damage: number,
  color: string,
  status?: { slow?: number; freeze?: number },
): void {
  addEffect(world, "burst", x, y, radius, color);
  const amount = damage * playerDamageScale(world);
  let landed = false;
  for (const enemy of [...world.enemies]) {
    if (dist(x, y, enemy.x, enemy.y) <= radius + enemy.radius) {
      if (status?.slow) enemy.slow = Math.max(enemy.slow, status.slow);
      if (status?.freeze) enemy.frozen = Math.max(enemy.frozen, status.freeze);
      // Route through the shared hit helper so a brute's frontal shield still
      // reduces the hit and a flank blast breaks it, instead of bypassing it.
      applyEnemyHit(world, enemy, amount, x, y);
      landed = true;
    }
  }
  if (world.boss) {
    const bossAmount = amount * 0.6;
    if (
      dist(x, y, world.boss.x, world.boss.y) <= radius + world.boss.radius &&
      !world.boss.shieldUp
    ) {
      addDamageNumber(
        world,
        world.boss.x,
        world.boss.y,
        bossAmount,
        world.combo.tier > 0,
      );
      landed = true;
    }
    damageBoss(world, bossAmount);
  }
  if (landed) registerComboHit(world);
}

function damageBoss(world: World, amount: number): void {
  const boss = world.boss;
  if (!boss || boss.shieldUp) return;
  boss.hp = Math.max(0, boss.hp - amount);
  boss.hitFlash = 0.12;
  const ratio = boss.hp / boss.maxHp;
  if (boss.id !== "dread") {
    if (boss.hp <= 0) {
      const next: BossId = boss.id === "kraken" ? "voltage" : "dread";
      const nextInfo = getBossInfo(next);
      pushToast(
        world,
        `${boss.name} defeated`,
        `${nextInfo.name} arrives with ${nextInfo.minionName}.`,
      );
      addEffect(
        world,
        "burst",
        boss.x,
        boss.y,
        160,
        "oklch(0.78 0.17 72)",
        0.8,
      );
      createBoss(world, next);
    }
    return;
  }
  if (boss.phase === 1 && ratio <= BOSS_PHASE_THRESHOLDS[0]) {
    boss.phase = 2;
    boss.shieldUp = true;
    boss.generators = makeGenerators();
    pushToast(
      world,
      "Phase 2 — Siege Mode",
      "Destroy 3 generators to break the shield.",
    );
  } else if (boss.phase === 2 && ratio <= BOSS_PHASE_THRESHOLDS[1]) {
    boss.phase = 3;
    boss.shieldUp = false;
    pushToast(world, "Phase 3 — Last Stand", "Dr. Dread is enraged.");
  }
  if (boss.hp <= 0) {
    world.bossDefeated = true;
    world.status = "victory";
  }
}

function makeGenerators(): Boss["generators"] {
  return [
    { id: 1, x: 240, y: 190, hp: 60, maxHp: 60, destroyed: false },
    {
      id: 2,
      x: WORLD_WIDTH - 240,
      y: 190,
      hp: 60,
      maxHp: 60,
      destroyed: false,
    },
    {
      id: 3,
      x: WORLD_WIDTH / 2,
      y: WORLD_HEIGHT - 130,
      hp: 60,
      maxHp: 60,
      destroyed: false,
    },
  ];
}

export function createBoss(world: World, id: BossId = "kraken"): void {
  const info = getBossInfo(id);
  const maxHp = id === "dread" ? BOSS_MAX_HP : info.maxHp;
  world.boss = {
    id,
    name: info.name,
    telegraph: null,
    x: WORLD_WIDTH / 2,
    y: 150,
    radius: id === "voltage" ? 38 : 46,
    hp: maxHp,
    maxHp,
    phase: 1,
    attackTimer: 1.6,
    summonTimer: 3,
    hitFlash: 0,
    generators: [],
    shieldUp: false,
    facing: Math.PI / 2,
    animTime: 0,
    attackAnim: null,
  };
  world.enemies = [];
  world.projectiles = [];
  // The boss fight replaces the wave run: mark the wave's spawn budget as
  // exhausted so the HUD's "Enemies remaining" counts only live enemies and
  // never shows a phantom backlog that can never spawn.
  world.waveSpawned = world.waveTotal;
  world.player.x = WORLD_WIDTH / 2;
  world.player.y = WORLD_HEIGHT - 110;
  world.player.blizzard = null;
}

export interface InputState {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  attack: boolean;
  ability1: boolean;
  ability2: boolean;
  ultimate: boolean;
  /** Shift held: descend while flying. */
  descend: boolean;
  /**
   * One-shot dodge-roll request (Shift when the hero is not flying). Consumed
   * by the next step; the later useGame task sets this on Shift.
   */
  dodge: boolean;
  /** One-shot flight toggle request (R key), consumed by the next step. */
  toggleFlight: boolean;
  aim: { x: number; y: number } | null;
  /**
   * First-person look direction (unit vector), set only when the pointer moves
   * so the camera does not drift while the player walks with a still pointer.
   */
  look: { x: number; y: number } | null;
}

/** Camera perspective, threaded into the world step for movement basis. */
export type CameraMode = "third" | "first";

/** Flight tuning: altitude clamp, rise/descend speed and hover height. */
const FLIGHT_MAX_ALTITUDE = 120;
const FLIGHT_RISE_SPEED = 90;
const FLIGHT_DESCEND_SPEED = 70;
const FLIGHT_HOVER_ALTITUDE = 40;

/**
 * Per-world input bookkeeping that is not part of the serializable world
 * state: the buffered attack timer. Kept on the world object via a WeakMap so
 * `createWorld` stays a pure data factory.
 */
const attackBuffer = new WeakMap<World, number>();

function bufferAttack(world: World): void {
  attackBuffer.set(world, ATTACK_BUFFER);
}

export function stepWorld(
  world: World,
  input: InputState,
  dt: number,
  cameraMode: CameraMode = "third",
): void {
  if (world.status !== "playing") {
    // Consume any pending one-shot edge triggers even when the run is not
    // stepping, so an R press that lands after the run ends cannot leak into
    // the next run and flip flight on its first frame.
    input.toggleFlight = false;
    input.dodge = false;
    return;
  }
  world.time += dt;
  const player = world.player;
  const hero = world.hero;

  player.invuln = Math.max(0, player.invuln - dt);
  player.hitFlash = Math.max(0, player.hitFlash - dt);
  player.basicTimer = Math.max(0, player.basicTimer - dt);
  player.ability1Timer = Math.max(0, player.ability1Timer - dt);
  player.ability2Timer = Math.max(0, player.ability2Timer - dt);
  player.ultimateActive = Math.max(0, player.ultimateActive - dt);
  player.shield = Math.max(0, player.shield - dt);
  player.invisible = Math.max(0, player.invisible - dt);
  player.backstab = Math.max(0, player.backstab - dt);
  player.flightNotice = Math.max(0, player.flightNotice - dt);
  player.dodgeTimer = Math.max(0, player.dodgeTimer - dt);
  player.dodgeCooldown = Math.max(0, player.dodgeCooldown - dt);
  player.invulnTimer = Math.max(0, player.invulnTimer - dt);
  player.animTime += dt;
  tickAnim(player, dt);

  if (world.powerUps.includes("regen") && player.hp < player.maxHp) {
    player.hp = Math.min(player.maxHp, player.hp + 3 * dt);
  }

  if (player.ultimateActive <= 0) {
    player.ultimateCharge = Math.min(
      100,
      player.ultimateCharge + (100 / hero.ultimateChargeSeconds) * dt,
    );
  }

  // Flight toggle (R): only Tank and Tech Hero can fly. Toggling off lets the
  // altitude descend smoothly below instead of snapping to the ground.
  if (input.toggleFlight) {
    input.toggleFlight = false;
    if (hero.canFly) {
      player.flying = !player.flying;
    } else {
      // Heroes that cannot fly get an immediate, visible "unavailable" notice
      // instead of silently ignoring R. Movement and altitude are untouched.
      player.flightNotice = FLIGHT_NOTICE_DURATION;
    }
  }
  if (!hero.canFly) player.flying = false;

  let dx = 0;
  let dy = 0;
  if (input.left) dx -= 1;
  if (input.right) dx += 1;
  if (input.up) dy -= 1;
  if (input.down) dy += 1;
  player.moving = dx !== 0 || dy !== 0;
  let moveDirX = 0;
  let moveDirY = 0;
  if (dx !== 0 || dy !== 0) {
    const len = Math.hypot(dx, dy);
    let moveX = dx / len;
    let moveY = dy / len;
    if (cameraMode === "first") {
      // Camera-relative basis: W goes where the hero looks, S backward, D to
      // the right of that look direction and A to the left. The basis is the
      // hero's look direction (`player.facing`), which in first person is
      // driven by the pointer and is NOT overwritten by movement below, so the
      // camera stays pointed where the player is looking while they strafe.
      const fx = player.facing.x;
      const fy = player.facing.y;
      const flen = Math.hypot(fx, fy) || 1;
      const nx = fx / flen;
      const ny = fy / flen;
      // Screen-right of facing (x, y) is (-y, x) in this world's axes.
      const rx = -ny;
      const ry = nx;
      const forward = -dy; // W (up) is +1 forward, S (down) is -1.
      const strafe = dx; // D (right) is +1, A (left) is -1.
      const wx = nx * forward + rx * strafe;
      const wy = ny * forward + ry * strafe;
      const wlen = Math.hypot(wx, wy) || 1;
      moveX = wx / wlen;
      moveY = wy / wlen;
    }
    moveDirX = moveX;
    moveDirY = moveY;
    const speed = hero.moveSpeed * (player.ultimateActive > 0 ? 1.25 : 1);
    // Resolve against building footprints first so the hero slides along walls
    // instead of passing through, then clamp to the world bounds.
    const resolved = resolveBuildingCollision(
      player.x + moveX * speed * dt,
      player.y + moveY * speed * dt,
      player.radius,
    );
    player.x = clamp(resolved.x, 24, world.width - 24);
    player.y = clamp(resolved.y, 24, world.height - 24);
    // In first person the look direction is authoritative and must not be
    // rotated by movement, or strafing would spin the camera. Only third person
    // turns the body to face the movement direction.
    if (cameraMode !== "first") {
      player.facing = { x: moveX, y: moveY };
    }
  }

  // Dodge roll (Shift when not flying): a short burst of movement with brief
  // invulnerability, then a cooldown before it can be used again. The roll
  // travels along the current movement direction, or the hero's facing when
  // idle, and resolves against building footprints like normal movement.
  // The one-shot flag is always consumed so a tap is never replayed later.
  if (input.dodge) {
    input.dodge = false;
    if (!player.flying && player.dodgeCooldown <= 0 && player.dodgeTimer <= 0) {
      const dirX = player.moving ? moveDirX : player.facing.x;
      const dirY = player.moving ? moveDirY : player.facing.y;
      const dirLen = Math.hypot(dirX, dirY) || 1;
      const nx = dirX / dirLen;
      const ny = dirY / dirLen;
      const resolved = resolveBuildingCollision(
        player.x + nx * DODGE.distance,
        player.y + ny * DODGE.distance,
        player.radius,
      );
      player.x = clamp(resolved.x, 24, world.width - 24);
      player.y = clamp(resolved.y, 24, world.height - 24);
      player.dodgeTimer = DODGE.duration;
      player.invulnTimer = DODGE.invulnerability;
      player.dodgeCooldown = skillStatsFor(world).dodgeCooldown;
      addEffect(
        world,
        "burst",
        player.x,
        player.y,
        34,
        "oklch(0.8 0.15 198)",
        0.3,
      );
    }
  }

  // Altitude: while flying, Space rises and Shift descends; otherwise the hero
  // descends smoothly back to the ground.
  if (player.flying) {
    if (input.ultimate) {
      player.z = Math.min(
        FLIGHT_MAX_ALTITUDE,
        player.z + FLIGHT_RISE_SPEED * dt,
      );
    } else if (input.descend) {
      player.z = Math.max(0, player.z - FLIGHT_DESCEND_SPEED * dt);
    } else if (player.z < FLIGHT_HOVER_ALTITUDE) {
      player.z = Math.min(
        FLIGHT_HOVER_ALTITUDE,
        player.z + FLIGHT_RISE_SPEED * 0.6 * dt,
      );
    }
  } else if (player.z > 0) {
    player.z = Math.max(0, player.z - FLIGHT_DESCEND_SPEED * dt);
  }

  // Look direction. In first person the pointer sets a stable look vector that
  // the camera follows and W/S/A/D move relative to; in third person the
  // pointer aim point turns the hero toward the cursor.
  if (cameraMode === "first") {
    if (input.look) player.facing = { x: input.look.x, y: input.look.y };
  } else if (input.aim) {
    const ax = input.aim.x - player.x;
    const ay = input.aim.y - player.y;
    const len = Math.hypot(ax, ay);
    if (len > 1) player.facing = { x: ax / len, y: ay / len };
  }

  // Buffer a fresh attack press so a quick tap/click is not lost between
  // frames or while the basic attack is still cooling down.
  if (input.attack) bufferAttack(world);
  const buffered = attackBuffer.get(world) ?? 0;
  if (buffered > 0) {
    attackBuffer.set(world, Math.max(0, buffered - dt));
    if (player.basicTimer <= 0) {
      attackBuffer.set(world, 0);
      player.basicTimer = hero.basicCooldown;
      setAnim(player, "basic", 0.22);
      performBasicAttack(world);
    }
  }
  if (input.ability1 && player.ability1Timer <= 0) {
    player.ability1Timer = hero.ability1.cooldown * cooldownMultiplier(world);
    setAnim(player, "ability1", 0.45);
    performAbility1(world);
  }
  if (input.ability2 && player.ability2Timer <= 0) {
    player.ability2Timer = hero.ability2.cooldown * cooldownMultiplier(world);
    setAnim(player, "ability2", 0.45);
    performAbility2(world);
  }
  if (
    input.ultimate &&
    !player.flying &&
    player.ultimateCharge >= 100 &&
    player.ultimateActive <= 0
  ) {
    player.ultimateCharge = 0;
    player.ultimateActive = 4;
    setAnim(player, "ultimate", 0.8);
    performUltimate(world);
  }
  updateBlizzard(world, dt);

  updateEnemies(world, dt);
  updateProjectiles(world, dt);
  updateCivilians(world, dt);
  updateEffects(world, dt);
  updateBoss(world, dt);
  stepHazards(world, dt, (enemy) => killEnemy(world, enemy));
  updateCombo(world, dt);
  updateDamageNumbers(world, dt);
  updateWaves(world, dt);
  ensureWaveProgress(world);

  if (player.hp <= 0) {
    player.hp = 0;
    world.status = "defeated";
  }
}

const FROST_BLUE = "oklch(0.86 0.1 225)";
const SHADE_PURPLE = "oklch(0.55 0.2 300)";
const VOLT_YELLOW = "oklch(0.9 0.18 100)";
const KRAKEN_TEAL = "oklch(0.7 0.12 190)";

function nearestEnemyTarget(
  world: World,
  range: number,
): { x: number; y: number; facing: number; radius: number } | null {
  const player = world.player;
  let best: { x: number; y: number; facing: number; radius: number } | null =
    null;
  let bestDist = range;
  const candidates: { x: number; y: number; facing: number; radius: number }[] =
    [...world.enemies];
  if (world.boss) candidates.push(world.boss);
  for (const entry of candidates) {
    const d = dist(entry.x, entry.y, player.x, player.y);
    if (d < bestDist) {
      bestDist = d;
      best = entry;
    }
  }
  return best;
}

function movePlayerTo(world: World, x: number, y: number): void {
  const player = world.player;
  const resolved = resolveBuildingCollision(x, y, player.radius);
  player.x = clamp(resolved.x, 24, world.width - 24);
  player.y = clamp(resolved.y, 24, world.height - 24);
}

function performAbility1(world: World): void {
  const player = world.player;
  const hero = world.hero;
  if (hero.id === "frostbite") {
    // Frost Nova: radial burst that freezes enemies briefly.
    damageEnemiesInRadius(
      world,
      player.x,
      player.y,
      hero.ability1.radius,
      hero.ability1.damage,
      FROST_BLUE,
      { freeze: 1.8 },
    );
    return;
  }
  if (hero.id === "shade") {
    // Shadow Step: teleport behind the nearest enemy, else blink forward.
    addEffect(world, "burst", player.x, player.y, 36, SHADE_PURPLE);
    const target = nearestEnemyTarget(world, hero.ability1.radius);
    if (target) {
      const awayX = target.x - player.x;
      const awayY = target.y - player.y;
      const len = Math.hypot(awayX, awayY) || 1;
      const offset = target.radius + player.radius + 6;
      movePlayerTo(
        world,
        target.x + (awayX / len) * offset,
        target.y + (awayY / len) * offset,
      );
      player.facing = { x: -awayX / len, y: -awayY / len };
    } else {
      movePlayerTo(
        world,
        player.x + player.facing.x * 160,
        player.y + player.facing.y * 160,
      );
    }
    player.backstab = 1.4;
    player.invuln = Math.max(player.invuln, 0.3);
    damageEnemiesInRadius(
      world,
      player.x,
      player.y,
      50,
      hero.ability1.damage,
      SHADE_PURPLE,
    );
    return;
  }
  damageEnemiesInRadius(
    world,
    player.x,
    player.y,
    hero.ability1.radius,
    hero.ability1.damage,
    "oklch(0.8 0.15 198)",
  );
}

function performAbility2(world: World): void {
  const player = world.player;
  const hero = world.hero;
  if (hero.id === "frostbite") {
    // Glacier Dash: slide forward on ice and chill the landing zone.
    addEffect(world, "burst", player.x, player.y, 40, FROST_BLUE);
    movePlayerTo(
      world,
      player.x + player.facing.x * 170,
      player.y + player.facing.y * 170,
    );
    player.invuln = Math.max(player.invuln, 0.35);
    damageEnemiesInRadius(
      world,
      player.x,
      player.y,
      hero.ability2.radius,
      hero.ability2.damage,
      FROST_BLUE,
      { slow: 3 },
    );
    return;
  }
  if (hero.id === "shade") {
    // Vanish: invisible; enemies lose their target; next hit is an ambush.
    player.invisible = 2.8;
    player.ambush = true;
    addEffect(world, "burst", player.x, player.y, 60, SHADE_PURPLE, 0.6);
    return;
  }
  damageEnemiesInRadius(
    world,
    player.x,
    player.y,
    hero.ability2.radius,
    hero.ability2.damage,
    "oklch(0.68 0.25 350)",
  );
}

function performUltimate(world: World): void {
  const player = world.player;
  const hero = world.hero;
  if (hero.id === "frostbite") {
    // Blizzard: a lingering storm handled per frame in updateBlizzard.
    player.blizzard = { x: player.x, y: player.y, t: 5 };
    addEffect(
      world,
      "burst",
      player.x,
      player.y,
      hero.ultimate.radius,
      FROST_BLUE,
      0.8,
    );
    return;
  }
  if (hero.id === "shade") {
    // Night Fall: chain strikes through up to six nearest enemies.
    const amount = hero.ultimate.damage * playerDamageScale(world);
    const targets = [...world.enemies]
      .filter(
        (enemy) =>
          dist(enemy.x, enemy.y, player.x, player.y) <= hero.ultimate.radius,
      )
      .sort(
        (a, b) =>
          dist(a.x, a.y, player.x, player.y) -
          dist(b.x, b.y, player.x, player.y),
      )
      .slice(0, 6);
    for (const enemy of targets) {
      addEffect(world, "hit", enemy.x, enemy.y, 30, SHADE_PURPLE, 0.45);
      enemy.hp -= amount;
      enemy.hitFlash = 0.2;
      addDamageNumber(world, enemy.x, enemy.y, amount, world.combo.tier > 0);
      if (enemy.hp <= 0) killEnemy(world, enemy);
    }
    if (
      world.boss &&
      dist(world.boss.x, world.boss.y, player.x, player.y) <=
        hero.ultimate.radius
    ) {
      addEffect(
        world,
        "hit",
        world.boss.x,
        world.boss.y,
        40,
        SHADE_PURPLE,
        0.45,
      );
      if (!world.boss.shieldUp) {
        addDamageNumber(
          world,
          world.boss.x,
          world.boss.y,
          amount * 1.2,
          world.combo.tier > 0,
        );
      }
      damageBoss(world, amount * 1.2);
    }
    if (targets.length > 0) registerComboHit(world);
    player.invisible = Math.max(player.invisible, 1);
    player.invuln = Math.max(player.invuln, 1);
    return;
  }
  damageEnemiesInRadius(
    world,
    player.x,
    player.y,
    hero.ultimate.radius,
    hero.ultimate.damage,
    "oklch(0.78 0.17 72)",
  );
}

/** Frostbite's Blizzard: slows and damages everything inside over time. */
function updateBlizzard(world: World, dt: number): void {
  const storm = world.player.blizzard;
  if (!storm) return;
  storm.t -= dt;
  if (storm.t <= 0) {
    world.player.blizzard = null;
    return;
  }
  const radius = world.hero.ultimate.radius;
  const amount = world.hero.ultimate.damage * playerDamageScale(world) * dt;
  let landed = false;
  for (const enemy of [...world.enemies]) {
    if (dist(storm.x, storm.y, enemy.x, enemy.y) <= radius + enemy.radius) {
      enemy.slow = Math.max(enemy.slow, 0.5);
      enemy.hp -= amount;
      landed = true;
      if (enemy.hp <= 0) killEnemy(world, enemy);
    }
  }
  const boss = world.boss;
  if (boss && dist(storm.x, storm.y, boss.x, boss.y) <= radius + boss.radius) {
    damageBoss(world, amount);
    if (!boss.shieldUp) landed = true;
  }
  if (landed) registerComboHit(world);
  if (Math.random() < dt * 6) {
    addEffect(
      world,
      "hit",
      storm.x + rand(-radius, radius) * 0.7,
      storm.y + rand(-radius, radius) * 0.7,
      18,
      FROST_BLUE,
      0.4,
    );
  }
}

/**
 * Nearest enemy within `range` whose direction is inside a wide aim cone around
 * the hero's facing. Used to steer ranged basic attacks so they connect.
 */
function aimAssistTarget(
  world: World,
  range: number,
): { id: number; x: number; y: number } | null {
  const player = world.player;
  const facing = player.facing;
  const faceLen = Math.hypot(facing.x, facing.y) || 1;
  const fx = facing.x / faceLen;
  const fy = facing.y / faceLen;
  // cos(75deg): a generous cone so "roughly in front" always qualifies.
  const minDot = 0.26;
  let best: { id: number; x: number; y: number } | null = null;
  let bestDist = range;
  for (const enemy of world.enemies) {
    const dx = enemy.x - player.x;
    const dy = enemy.y - player.y;
    const d = Math.hypot(dx, dy);
    if (d > range || d < 1) continue;
    const dot = (dx / d) * fx + (dy / d) * fy;
    if (dot < minDot) continue;
    if (d < bestDist) {
      bestDist = d;
      best = { id: enemy.id, x: enemy.x, y: enemy.y };
    }
  }
  return best;
}

function performBasicAttack(world: World): void {
  const player = world.player;
  const hero = world.hero;
  let amount = hero.basicDamage * playerDamageScale(world);
  const reach = hero.basicRange;
  const isRanged = reach > 120;
  if (hero.id === "shade") {
    // Backstab: bonus damage while unseen or right after Shadow Step; Vanish
    // ambush adds a further burst and breaks invisibility.
    if (player.invisible > 0 || player.backstab > 0) amount *= 1.75;
    if (player.ambush) {
      amount *= 1.6;
      player.ambush = false;
      player.invisible = 0;
      addEffect(world, "burst", player.x, player.y, 40, SHADE_PURPLE);
    }
  }

  if (isRanged) {
    // Aim assist: snap the shot toward the nearest minion inside the hero's
    // basic range and roughly in front, so a ranged basic cannot whiff a target
    // that is already in reach. Falls back to the hero's facing when none.
    const aim = aimAssistTarget(world, reach);
    const dirX = aim ? aim.x - player.x : player.facing.x;
    const dirY = aim ? aim.y - player.y : player.facing.y;
    const dirLen = Math.hypot(dirX, dirY) || 1;
    const nx = dirX / dirLen;
    const ny = dirY / dirLen;
    const targetX = player.x + nx * reach;
    const targetY = player.y + ny * reach;
    world.projectiles.push({
      id: world.nextId++,
      x: player.x,
      y: player.y,
      vx: nx * 620,
      vy: ny * 620,
      radius: 16,
      damage: amount,
      life: 0.7,
      hostile: false,
      chill: hero.id === "frostbite",
      homing: aim ? aim.id : undefined,
    });
    addEffect(
      world,
      "hit",
      targetX,
      targetY,
      22,
      hero.id === "frostbite" ? FROST_BLUE : "oklch(0.96 0.008 265)",
    );
    // Rescue cages: a ranged hero standing within reach of a cage chips it with
    // the same basic attack, so cages are breakable by every hero and not only
    // by the projectile path (which aim assist steers toward enemies).
    hitCagesInRadius(world, player.x, player.y, reach, amount);
    return;
  }

  // Melee: sweep a generous radius around the hero so any enemy within reach
  // (in front, beside, or already touching the hero) is hit. The old test
  // sampled a single point `reach` px ahead, which missed enemies that had
  // closed to contact range — the reason "Enemies remaining" never dropped.
  const hitRadius = reach + player.radius;
  addEffect(
    world,
    "burst",
    player.x + player.facing.x * reach * 0.5,
    player.y + player.facing.y * reach * 0.5,
    hitRadius,
    hero.id === "shade" ? SHADE_PURPLE : "oklch(0.96 0.008 265)",
  );
  for (const enemy of [...world.enemies]) {
    if (
      dist(player.x, player.y, enemy.x, enemy.y) <=
      hitRadius + enemy.radius
    ) {
      applyEnemyHit(world, enemy, amount, player.x, player.y);
    }
  }
  // Rescue cages: an intact cage within reach takes one hit per swing. The
  // cage is checked before the boss so a punch that lands on a cage is never
  // swallowed by another branch.
  hitCagesInRadius(world, player.x, player.y, hitRadius, amount);
  if (
    world.boss &&
    dist(player.x, player.y, world.boss.x, world.boss.y) <=
      hitRadius + world.boss.radius
  ) {
    if (!world.boss.shieldUp) {
      addDamageNumber(
        world,
        world.boss.x,
        world.boss.y,
        amount,
        world.combo.tier > 0,
      );
    }
    damageBoss(world, amount);
  }
  registerComboHit(world);
}

function updateEnemies(world: World, dt: number): void {
  const player = world.player;
  const sparkExplosions: Enemy[] = [];
  for (const enemy of world.enemies) {
    enemy.hitFlash = Math.max(0, enemy.hitFlash - dt);
    enemy.wobble += dt * 4;
    enemy.animTime += dt;
    tickAnim(enemy, dt);
    enemy.slow = Math.max(0, enemy.slow - dt);
    enemy.frozen = Math.max(0, enemy.frozen - dt);
    if (enemy.frozen > 0) continue;
    const hidden = player.invisible > 0;
    // Brute shield: tick the break timer and restore the shield when it lapses.
    if (enemy.minionRole === "brute") {
      if (enemy.shieldBreakTimer && enemy.shieldBreakTimer > 0) {
        enemy.shieldBreakTimer = Math.max(0, enemy.shieldBreakTimer - dt);
        if (enemy.shieldBreakTimer <= 0) enemy.shielded = true;
      }
    }
    // While the hero is invisible, enemies lose the target and wander.
    let angle = hidden
      ? enemy.facing + Math.sin(enemy.wobble * 0.5) * 0.08
      : Math.atan2(player.y - enemy.y, player.x - enemy.x);
    enemy.facing = angle;
    enemy.facingAngle = angle;
    const toPlayer = dist(enemy.x, enemy.y, player.x, player.y);
    const slowFactor = enemy.slow > 0 ? 0.45 : 1;
    const hiddenFactor = hidden ? 0.4 : 1;
    let speed = enemy.speed * slowFactor * hiddenFactor;
    let moveAngle = angle;

    if (!hidden && enemy.minionRole === "charger") {
      // Charger: wind up, then dash at the player; recover on a cooldown.
      enemy.dashCooldown = Math.max(0, (enemy.dashCooldown ?? 0) - dt);
      if ((enemy.dashTimer ?? 0) > 0) {
        enemy.dashTimer = Math.max(0, (enemy.dashTimer ?? 0) - dt);
        speed = CHARGER_DASH_SPEED * slowFactor;
        if (enemy.dashTimer <= 0) {
          enemy.dashCooldown = CHARGER_DASH_COOLDOWN;
        }
      } else if (
        (enemy.dashCooldown ?? 0) <= 0 &&
        toPlayer <= CHARGER_DASH_RANGE &&
        toPlayer > enemy.radius + player.radius
      ) {
        // Brief windup telegraph, then the dash begins.
        if (!enemy.attackAnim) setAnim(enemy, "slam", CHARGER_WINDUP);
        enemy.dashTimer = CHARGER_DASH_DURATION;
        speed = CHARGER_DASH_SPEED * slowFactor;
      }
    } else if (!hidden && enemy.minionRole === "blaster") {
      // Blaster: hold a preferred firing range, strafing to keep it, and fire.
      enemy.attackCooldown = Math.max(0, (enemy.attackCooldown ?? 0) - dt);
      const band = BLASTER_RANGE_BAND;
      if (toPlayer < BLASTER_PREFERRED_RANGE - band) {
        // Too close: back away from the player.
        moveAngle = angle + Math.PI;
      } else if (toPlayer > BLASTER_PREFERRED_RANGE + band) {
        // Too far: close in.
        moveAngle = angle;
      } else {
        // In the band: strafe sideways around the player.
        moveAngle = angle + Math.PI / 2;
      }
      if (
        (enemy.attackCooldown ?? 0) <= 0 &&
        toPlayer <= BLASTER_PREFERRED_RANGE + band
      ) {
        enemy.attackCooldown = BLASTER_FIRE_COOLDOWN;
        setAnim(enemy, "shot", 0.3);
        const shotAngle = Math.atan2(player.y - enemy.y, player.x - enemy.x);
        world.projectiles.push({
          id: world.nextId++,
          x: enemy.x,
          y: enemy.y,
          vx: Math.cos(shotAngle) * BLASTER_SHOT_SPEED,
          vy: Math.sin(shotAngle) * BLASTER_SHOT_SPEED,
          radius: 8,
          damage: BLASTER_SHOT_DAMAGE * ENEMY_DAMAGE_MULTIPLIER,
          life: 2.2,
          hostile: true,
        });
      }
    }

    // Drone crabs scuttle sideways: strafe across the chase direction.
    if (enemy.kind === "crab") moveAngle += Math.sin(enemy.animTime * 3) * 1.2;
    const prevX = enemy.x;
    const prevY = enemy.y;
    const resolved = resolveBuildingCollision(
      enemy.x + Math.cos(moveAngle) * speed * dt,
      enemy.y + Math.sin(moveAngle) * speed * dt,
      enemy.radius,
    );
    enemy.x = clamp(resolved.x, 16, world.width - 16);
    enemy.y = clamp(resolved.y, 16, world.height - 16);
    // A charger dash is a fast lunge: if its swept path crosses the hero this
    // frame it lands the hit even when the step would otherwise tunnel past.
    const dashing = (enemy.dashTimer ?? 0) > 0;
    const sweptHit =
      dashing &&
      segmentPointDistance(prevX, prevY, enemy.x, enemy.y, player.x, player.y) <
        enemy.radius + player.radius;
    if (
      !hidden &&
      (sweptHit ||
        dist(enemy.x, enemy.y, player.x, player.y) <
          enemy.radius + player.radius)
    ) {
      if (enemy.kind === "sparkbot") {
        // Spark bots explode on contact.
        sparkExplosions.push(enemy);
        continue;
      }
      if (!enemy.attackAnim) setAnim(enemy, "contact", 0.3);
      if (player.invuln <= 0 && player.invulnTimer <= 0) {
        player.hp -= enemy.damage;
        player.invuln = PLAYER_HIT_COOLDOWN;
        player.hitFlash = 0.3;
      }
    }
  }
  for (const bot of sparkExplosions) {
    world.enemies = world.enemies.filter((entry) => entry.id !== bot.id);
    addEffect(world, "burst", bot.x, bot.y, 60, VOLT_YELLOW);
    if (player.invuln <= 0 && player.invulnTimer <= 0) {
      player.hp -= bot.damage;
      player.invuln = PLAYER_HIT_COOLDOWN;
      player.hitFlash = 0.3;
    }
  }
}

function updateProjectiles(world: World, dt: number): void {
  const player = world.player;
  const survivors: Projectile[] = [];
  for (const shot of world.projectiles) {
    const prevX = shot.x;
    const prevY = shot.y;
    if (!shot.hostile && shot.homing !== undefined) {
      // Mild homing: steer the shot toward its locked target so a minion that
      // strafes or closes in cannot slip past the projectile.
      const target = world.enemies.find((enemy) => enemy.id === shot.homing);
      if (target) {
        const speed = Math.hypot(shot.vx, shot.vy) || 1;
        const desiredX = target.x - shot.x;
        const desiredY = target.y - shot.y;
        const desiredLen = Math.hypot(desiredX, desiredY) || 1;
        const steer = 0.35;
        const vx = shot.vx / speed + (desiredX / desiredLen) * steer;
        const vy = shot.vy / speed + (desiredY / desiredLen) * steer;
        const vLen = Math.hypot(vx, vy) || 1;
        shot.vx = (vx / vLen) * speed;
        shot.vy = (vy / vLen) * speed;
      }
    }
    shot.x += shot.vx * dt;
    shot.y += shot.vy * dt;
    shot.life -= dt;
    if (
      shot.life <= 0 ||
      shot.x < 0 ||
      shot.x > world.width ||
      shot.y < 0 ||
      shot.y > world.height
    ) {
      continue;
    }
    if (shot.hostile) {
      if (
        player.invisible <= 0 &&
        dist(shot.x, shot.y, player.x, player.y) < shot.radius + player.radius
      ) {
        if (player.invuln <= 0 && player.invulnTimer <= 0) {
          player.hp -= shot.damage;
          player.invuln = PLAYER_HIT_COOLDOWN;
          player.hitFlash = 0.3;
        }
        continue;
      }
    } else {
      let consumed = false;
      for (const enemy of [...world.enemies]) {
        // Swept test: the shot's path this frame plus its radius, so a fast
        // projectile cannot tunnel past a small minion between frames.
        if (
          segmentPointDistance(prevX, prevY, shot.x, shot.y, enemy.x, enemy.y) <
          shot.radius + enemy.radius
        ) {
          applyEnemyHit(world, enemy, shot.damage, prevX, prevY);
          if (shot.chill) enemy.slow = Math.max(enemy.slow, 2);
          registerComboHit(world);
          consumed = true;
          break;
        }
      }
      if (
        !consumed &&
        world.boss &&
        dist(shot.x, shot.y, world.boss.x, world.boss.y) <
          shot.radius + world.boss.radius
      ) {
        if (!world.boss.shieldUp) {
          addDamageNumber(
            world,
            world.boss.x,
            world.boss.y,
            shot.damage,
            world.combo.tier > 0,
          );
        }
        damageBoss(world, shot.damage);
        registerComboHit(world);
        consumed = true;
      }
      if (!consumed) {
        // Rescue cages: a shot that reaches an intact cage chips it once.
        for (const civ of world.civilians) {
          if (civ.cageBroken || civ.rescued) continue;
          if (
            segmentPointDistance(prevX, prevY, shot.x, shot.y, civ.x, civ.y) <
            shot.radius + CAGE_RADIUS
          ) {
            hitCage(world, civ, shot.damage);
            registerComboHit(world);
            consumed = true;
            break;
          }
        }
      }
      if (consumed) continue;
    }
    survivors.push(shot);
  }
  world.projectiles = survivors;
}

/** Civilian wander speed (world px/s). Slow enough to read as a stroll. */
const CIVILIAN_WANDER_SPEED = 14;

function updateCivilians(world: World, dt: number): void {
  for (const civ of world.civilians) {
    // A caged civilian stays put inside its cage until the cage is broken; it
    // is never freed by proximity. Only a freed civilian wanders.
    if (civ.cageBroken === false) continue;
    if (civ.rescued) continue;
    // Gentle deterministic wander: each freed civilian drifts along a slow sine
    // path keyed off its id and the world clock. The next step is resolved
    // against building footprints so a civilian never walks into a facade — it
    // slides along the wall and stays on open streets and plazas.
    const phase = world.time * 0.5 + civ.id * 1.7;
    const stepX = Math.cos(phase) * CIVILIAN_WANDER_SPEED * dt;
    const stepY = Math.sin(phase * 0.8) * CIVILIAN_WANDER_SPEED * dt;
    const resolved = resolveBuildingCollision(
      civ.x + stepX,
      civ.y + stepY,
      CIVILIAN_RADIUS,
    );
    civ.x = clamp(resolved.x, 24, world.width - 24);
    civ.y = clamp(resolved.y, 24, world.height - 24);
  }
}

function updateEffects(world: World, dt: number): void {
  for (const effect of world.effects) effect.life -= dt;
  world.effects = world.effects.filter((effect) => effect.life > 0);
}

function updateBoss(world: World, dt: number): void {
  const boss = world.boss;
  if (!boss) return;
  const player = world.player;
  boss.hitFlash = Math.max(0, boss.hitFlash - dt);
  boss.animTime += dt;
  tickAnim(boss, dt);
  boss.facing = Math.atan2(player.y - boss.y, player.x - boss.x);

  if (boss.id === "kraken") {
    updateKraken(world, boss, dt);
    return;
  }
  if (boss.id === "voltage") {
    updateVoltage(world, boss, dt);
    return;
  }

  // Dr. Dread summons minions in every phase, including while the shield is up.
  // The cap counts only minions summoned during this boss fight.
  boss.summonTimer -= dt;
  if (boss.summonTimer <= 0 && world.enemies.length < BOSS_SUMMON_CAP) {
    boss.summonTimer = boss.phase === 3 ? 3 : 4;
    setAnim(boss, "summon", 0.6);
    spawnEnemy(world, "minion");
  }

  if (boss.shieldUp) {
    for (const gen of boss.generators) {
      if (gen.destroyed) continue;
      if (dist(gen.x, gen.y, player.x, player.y) < 34 + player.radius) {
        gen.hp -= 40 * ENEMY_DAMAGE_MULTIPLIER * dt * damageMultiplier(world);
        if (gen.hp <= 0) {
          gen.destroyed = true;
          addEffect(world, "burst", gen.x, gen.y, 40, "oklch(0.78 0.17 72)");
        }
      }
    }
    if (boss.generators.every((gen) => gen.destroyed)) {
      boss.shieldUp = false;
      pushToast(
        world,
        "Force field down",
        "Dr. Dread is exposed — hit him now.",
      );
    }
    return;
  }

  boss.attackTimer -= dt;
  if (boss.attackTimer <= 0) {
    setAnim(boss, boss.phase === 3 ? "slam" : "shot", 0.4);
    if (boss.phase === 1) {
      boss.attackTimer = 1.5;
      fireBossShot(world, boss, player, 1);
    } else if (boss.phase === 2) {
      boss.attackTimer = 1.1;
      fireBossShot(world, boss, player, 3);
    } else {
      boss.attackTimer = 0.8;
      fireBossShot(world, boss, player, 5);
      if (
        dist(boss.x, boss.y, player.x, player.y) < 120 &&
        player.invuln <= 0 &&
        player.invulnTimer <= 0
      ) {
        player.hp -= 8 * ENEMY_DAMAGE_MULTIPLIER;
        player.invuln = PLAYER_HIT_COOLDOWN;
        player.hitFlash = 0.3;
      }
    }
  }
}

function hurtPlayer(world: World, amount: number): void {
  const player = world.player;
  if (player.invuln > 0 || player.invulnTimer > 0) return;
  player.hp -= amount;
  player.invuln = PLAYER_HIT_COOLDOWN;
  player.hitFlash = 0.3;
}

function summonNearBoss(
  world: World,
  boss: Boss,
  kind: EnemyKind,
  count: number,
  interval: number,
  dt: number,
): void {
  boss.summonTimer -= dt;
  if (boss.summonTimer > 0 || world.enemies.length >= BOSS_SUMMON_CAP + 1)
    return;
  boss.summonTimer = interval;
  setAnim(boss, "summon", 0.6);
  for (let i = 0; i < count; i += 1) spawnEnemy(world, kind, boss);
}

/** Iron Kraken: telegraphed tentacle slams on the hero's spot + drone crabs. */
function updateKraken(world: World, boss: Boss, dt: number): void {
  const player = world.player;
  const enraged = boss.hp / boss.maxHp < 0.5;
  summonNearBoss(world, boss, "crab", 2, enraged ? 4 : 5, dt);
  if (boss.telegraph) {
    boss.telegraph.t -= dt;
    if (boss.telegraph.t <= 0) {
      const slam = boss.telegraph;
      boss.telegraph = null;
      setAnim(boss, "slam", 0.4);
      addEffect(world, "burst", slam.x, slam.y, slam.radius, KRAKEN_TEAL, 0.5);
      if (
        dist(slam.x, slam.y, player.x, player.y) <
        slam.radius + player.radius
      )
        hurtPlayer(world, 14 * ENEMY_DAMAGE_MULTIPLIER);
    }
    return;
  }
  boss.attackTimer -= dt;
  if (boss.attackTimer <= 0 && player.invisible <= 0) {
    boss.attackTimer = enraged ? 1.4 : 2;
    setAnim(boss, "shot", 0.5);
    boss.telegraph = {
      x: player.x,
      y: player.y,
      radius: enraged ? 100 : 85,
      t: 1.1,
    };
  }
}

/** Voltage: chain lightning that arcs to the hero + spark bots. */
function updateVoltage(world: World, boss: Boss, dt: number): void {
  const player = world.player;
  summonNearBoss(world, boss, "sparkbot", 1, 3, dt);
  // Voltage drifts side to side across the plaza (80% of the shared boss speed).
  boss.x =
    WORLD_WIDTH / 2 +
    Math.sin(
      boss.animTime * 0.6 * ENEMY_SPEED_MULTIPLIER * VOLTAGE_SPEED_FACTOR,
    ) *
      300;
  boss.attackTimer -= dt;
  if (boss.attackTimer > 0 || player.invisible > 0) return;
  boss.attackTimer = boss.hp / boss.maxHp < 0.5 ? 1.3 : 1.8;
  if (dist(boss.x, boss.y, player.x, player.y) > 620) return;
  setAnim(boss, "shot", 0.4);
  // The bolt arcs through each spark bot near the path before striking.
  const steps = 4;
  for (let i = 1; i <= steps; i += 1) {
    const t = i / steps;
    addEffect(
      world,
      "hit",
      boss.x + (player.x - boss.x) * t + rand(-18, 18),
      boss.y + (player.y - boss.y) * t + rand(-18, 18),
      24,
      VOLT_YELLOW,
      0.3,
    );
  }
  const relays = world.enemies.filter(
    (enemy) =>
      enemy.kind === "sparkbot" &&
      dist(enemy.x, enemy.y, player.x, player.y) < 200,
  ).length;
  hurtPlayer(
    world,
    (8 + relays * 2) * ENEMY_DAMAGE_MULTIPLIER * VOLTAGE_DAMAGE_FACTOR,
  );
}

function fireBossShot(
  world: World,
  boss: Boss,
  player: Player,
  count: number,
): void {
  const base = Math.atan2(player.y - boss.y, player.x - boss.x);
  const spread = 0.22;
  for (let i = 0; i < count; i += 1) {
    const offset = (i - (count - 1) / 2) * spread;
    const angle = base + offset;
    world.projectiles.push({
      id: world.nextId++,
      x: boss.x,
      y: boss.y,
      vx: Math.cos(angle) * 240 * ENEMY_SPEED_MULTIPLIER,
      vy: Math.sin(angle) * 240 * ENEMY_SPEED_MULTIPLIER,
      radius: 9,
      damage: 10 * ENEMY_DAMAGE_MULTIPLIER,
      life: 3,
      hostile: true,
    });
  }
}

function updateWaves(world: World, dt: number): void {
  if (world.boss) return;
  if (world.waveSpawned < world.waveTotal) {
    world.spawnTimer -= dt;
    if (world.spawnTimer <= 0) {
      const droneEvery = world.wave >= 2 ? 3 : 4;
      const kind =
        world.waveSpawned % droneEvery === droneEvery - 1 ? "drone" : "minion";
      spawnEnemy(world, kind);
      world.waveSpawned += 1;
      world.spawnTimer = world.wave <= 1 ? WAVE1_SPAWN_INTERVAL : 0.7;
    }
    return;
  }
  // Spawn budget exhausted: advance once every spawned enemy is defeated.
  advanceWaveIfCleared(world);
}

/**
 * Single wave-advance path. Advances only when the wave's spawn budget is
 * exhausted and no enemies remain, so the normal path and the safety net can
 * never both fire on the same frame (which would skip a wave). Returns true
 * when the wave advanced.
 */
function advanceWaveIfCleared(world: World): boolean {
  if (world.boss) return false;
  // Clamp a spawn counter that somehow overshot its total so the wave can still
  // clear instead of waiting on a phantom backlog that can never spawn.
  if (world.waveSpawned > world.waveTotal) world.waveSpawned = world.waveTotal;
  if (world.waveSpawned < world.waveTotal) return false;
  if (world.enemies.length > 0) return false;
  if (world.wave >= world.totalWaves) return false;
  world.wave += 1;
  world.waveSpawned = 0;
  world.waveTotal = WAVE_TOTALS[world.wave - 1];
  world.spawnTimer = 1.2;
  pushToast(
    world,
    `Wave ${world.wave} of ${world.totalWaves}`,
    "Dr. Dread sends more minions.",
  );
  return true;
}

/**
 * Safety net against a stalled wave: if the wave's spawn budget is exhausted
 * and no enemies remain, force the next wave to start on the following frame
 * even if the normal path was skipped (e.g. a kill landed mid-frame). Shares
 * the same guarded advance as updateWaves so a wave is never skipped.
 */
function ensureWaveProgress(world: World): void {
  advanceWaveIfCleared(world);
}

export function buildHud(world: World): HudState {
  const player = world.player;
  const hero = world.hero;
  const boss = world.boss;
  const heroProgress = world.progress.heroes[hero.id] ?? {
    xp: 0,
    level: 1,
    skillPoints: 0,
    chosenSkills: [],
  };
  return {
    heroName: hero.name,
    heroId: hero.id,
    hp: Math.max(0, Math.round(player.hp)),
    maxHp: player.maxHp,
    wave: world.wave,
    totalWaves: world.totalWaves,
    enemiesRemaining:
      world.enemies.length + Math.max(0, world.waveTotal - world.waveSpawned),
    ability1: {
      name: hero.ability1.name,
      remaining: player.ability1Timer,
      total: hero.ability1.cooldown * cooldownMultiplier(world),
    },
    ability2: {
      name: hero.ability2.name,
      remaining: player.ability2Timer,
      total: hero.ability2.cooldown * cooldownMultiplier(world),
    },
    ultimate: {
      name: hero.ultimate.name,
      percent: Math.round(player.ultimateCharge),
      ready: player.ultimateCharge >= 100,
    },
    quests: SIDE_QUESTS.map((quest) => ({
      id: quest.id,
      name: quest.name,
      progress: world.questProgress[quest.id],
      target: quest.target,
      done: world.questProgress[quest.id] >= quest.target,
    })),
    powerUps: SIDE_QUESTS.filter((quest) =>
      world.powerUps.includes(quest.powerUp.id),
    ).map((quest) => quest.powerUp),
    bossUnlocked: world.bossUnlocked,
    boss: boss
      ? {
          id: boss.id,
          name: boss.name,
          minionName: getBossInfo(boss.id).minionName,
          signature: getBossInfo(boss.id).signature,
          hpPercent: Math.max(0, Math.round((boss.hp / boss.maxHp) * 100)),
          phase: boss.phase,
          phaseLabel:
            boss.id === "dread"
              ? BOSS_PHASE_LABELS[boss.phase]
              : `${getBossInfo(boss.id).location} — ${getBossInfo(boss.id).signature}`,
          generatorsDestroyed: boss.generators.filter((gen) => gen.destroyed)
            .length,
          shieldUp: boss.shieldUp,
        }
      : null,
    toasts: world.toasts,
    status: world.status,
    canFly: hero.canFly,
    flying: player.flying,
    altitude: Math.round(player.z),
    flightNotice: player.flightNotice,
    combo: world.combo.count,
    comboTier: world.combo.tier,
    comboTimer: world.combo.timer,
    level: heroProgress.level,
    xp: heroProgress.xp,
    xpToNext: xpForLevel(heroProgress.level),
    skillPoints: heroProgress.skillPoints,
    switchReady: world.switchCooldown <= 0,
    switchCooldown: world.switchCooldown,
    dodgeReady: player.dodgeCooldown <= 0 && player.dodgeTimer <= 0,
    dodgeCooldown: player.dodgeCooldown,
    secondHero: world.secondHero,
    damageNumbers: world.damageNumbers,
    hazards: world.hazards,
    minimap: buildMinimap(world),
  };
}

/** Compact minimap snapshot: player, enemies (boss flagged), civilians, quests. */
function buildMinimap(world: World): HudState["minimap"] {
  const enemies = world.enemies.map((enemy) => ({
    x: enemy.x,
    y: enemy.y,
    boss: false,
  }));
  if (world.boss) {
    enemies.push({ x: world.boss.x, y: world.boss.y, boss: true });
  }
  const quests: { x: number; y: number }[] = [];
  if (world.boss?.generators) {
    for (const gen of world.boss.generators) {
      if (!gen.destroyed) quests.push({ x: gen.x, y: gen.y });
    }
  }
  return {
    player: { x: world.player.x, y: world.player.y },
    enemies,
    civilians: world.civilians
      .filter((civ) => !civ.rescued)
      .map((civ) => ({ x: civ.x, y: civ.y })),
    quests,
  };
}

export type { PowerUpId };
