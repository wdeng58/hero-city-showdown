import type { Progress } from "@/game/progress";

export type HeroId =
  | "speedster"
  | "tank"
  | "blaster"
  | "tech"
  | "frostbite"
  | "shade";

export type GameMode = "campaign" | "survival" | "bossRush";

export interface DamageNumber {
  id: number;
  x: number;
  y: number;
  amount: number;
  age: number;
  crit: boolean;
}

export interface Hazard {
  id: number;
  kind: "car" | "debris" | "puddle";
  x: number;
  y: number;
  radius: number;
  timer: number;
  armed: boolean;
  cooldown: number;
}

export interface MinimapState {
  player: { x: number; y: number };
  enemies: { x: number; y: number; boss: boolean }[];
  civilians: { x: number; y: number }[];
  quests: { x: number; y: number }[];
}

export type BossId = "kraken" | "voltage" | "dread";

export type Screen = "select" | "arena" | "boss" | "result";

export type PowerUpId = "damage" | "regen" | "cooldown";

export interface PowerUp {
  id: PowerUpId;
  name: string;
  description: string;
}

export interface QuestDef {
  id: string;
  name: string;
  target: number;
  powerUp: PowerUp;
}

export interface HeroKit {
  id: HeroId;
  name: string;
  role: string;
  maxHealth: number;
  moveSpeed: number;
  basicDamage: number;
  basicRange: number;
  basicCooldown: number;
  ability1: { name: string; cooldown: number; damage: number; radius: number };
  ability2: { name: string; cooldown: number; damage: number; radius: number };
  ultimate: { name: string; damage: number; radius: number };
  ultimateChargeSeconds: number;
  /** Tank and Tech Hero can toggle flight with R. */
  canFly: boolean;
}

export interface Vec {
  x: number;
  y: number;
}

export type AttackAnimKind =
  | "basic"
  | "ability1"
  | "ability2"
  | "ultimate"
  | "contact"
  | "shot"
  | "summon"
  | "slam";

/** Visual-only attack pose state; t counts down from dur to 0. */
export interface AttackAnim {
  kind: AttackAnimKind;
  t: number;
  dur: number;
}

export type EnemyKind = "minion" | "drone" | "crab" | "sparkbot";

/**
 * Minion archetype that decides its move set:
 * - `charger`: fast melee that closes in and performs a dash attack.
 * - `blaster`: ranged that keeps distance and fires projectiles.
 * - `brute`: slow shielded tank that blocks frontal hits.
 */
export type MinionRole = "charger" | "blaster" | "brute";

export interface Enemy {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  speed: number;
  radius: number;
  damage: number;
  hitFlash: number;
  wobble: number;
  facing: number;
  animTime: number;
  attackAnim: AttackAnim | null;
  /** Seconds of remaining slow (movement x0.45). */
  slow: number;
  /** Seconds of remaining freeze (no movement, no contact damage). */
  frozen: number;
  /** Minion archetype (charger / blaster / brute); undefined for non-minions. */
  minionRole?: MinionRole;
  /** Seconds until this minion may attack again (0 = ready). */
  attackCooldown?: number;
  /** Seconds remaining in an active charger dash (0 = not dashing). */
  dashTimer?: number;
  /** Seconds until the charger may dash again (0 = ready). */
  dashCooldown?: number;
  /** Brute only: true while its frontal shield is up and blocking hits. */
  shielded?: boolean;
  /** Brute only: seconds the shield stays broken after a flank hit (0 = intact). */
  shieldBreakTimer?: number;
  /** Radians the minion is facing, used to decide frontal vs flank hits. */
  facingAngle?: number;
}

export interface Civilian {
  id: number;
  x: number;
  y: number;
  rescued: boolean;
  /** Remaining cage hit points (0 = cage broken). */
  cageHp?: number;
  /** Maximum cage hit points, for damage display. */
  cageMaxHp?: number;
  /** True once the cage has been broken and the civilian freed. */
  cageBroken?: boolean;
}

export interface Projectile {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  life: number;
  hostile: boolean;
  /** Frostbite ice shard: slows the enemy it hits. */
  chill?: boolean;
  /** Ranged basic: id of the enemy this shot steers toward. */
  homing?: number;
}

export interface Generator {
  id: number;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  destroyed: boolean;
}

export interface Effect {
  id: number;
  kind: "burst" | "hit" | "beam";
  x: number;
  y: number;
  radius: number;
  life: number;
  maxLife: number;
  color: string;
}

export interface Player {
  x: number;
  y: number;
  /** Altitude above the ground in world units (0 = grounded). */
  z: number;
  radius: number;
  hp: number;
  maxHp: number;
  facing: Vec;
  invuln: number;
  hitFlash: number;
  basicTimer: number;
  ability1Timer: number;
  ability2Timer: number;
  ultimateCharge: number;
  ultimateActive: number;
  shield: number;
  moving: boolean;
  animTime: number;
  attackAnim: AttackAnim | null;
  /** Shade Vanish: seconds of invisibility (enemies lose their target). */
  invisible: number;
  /** Shade: next basic hit deals bonus damage after Vanish. */
  ambush: boolean;
  /** Shade: seconds of backstab window after Shadow Step. */
  backstab: number;
  /** Frostbite Blizzard storm zone. */
  blizzard: { x: number; y: number; t: number } | null;
  /** Flight toggled on (Tank / Tech Hero only). */
  flying: boolean;
  /** Seconds remaining on the "cannot fly" notice after pressing R. */
  flightNotice: number;
  /** Seconds until the dodge roll is available again. */
  dodgeCooldown: number;
  /** Seconds remaining in the active dodge roll (0 = not dodging). */
  dodgeTimer: number;
  /** Seconds of dodge invulnerability remaining. */
  invulnTimer: number;
}

export interface Boss {
  id: BossId;
  name: string;
  /** Kraken tentacle slam target: lands when t reaches 0. */
  telegraph: { x: number; y: number; radius: number; t: number } | null;
  x: number;
  y: number;
  radius: number;
  hp: number;
  maxHp: number;
  phase: 1 | 2 | 3;
  attackTimer: number;
  summonTimer: number;
  hitFlash: number;
  generators: Generator[];
  shieldUp: boolean;
  facing: number;
  animTime: number;
  attackAnim: AttackAnim | null;
}

export interface Toast {
  id: number;
  title: string;
  detail: string;
}

export interface HudState {
  heroName: string;
  heroId: HeroId;
  hp: number;
  maxHp: number;
  wave: number;
  totalWaves: number;
  enemiesRemaining: number;
  ability1: { name: string; remaining: number; total: number };
  ability2: { name: string; remaining: number; total: number };
  ultimate: { name: string; percent: number; ready: boolean };
  quests: {
    id: string;
    name: string;
    progress: number;
    target: number;
    done: boolean;
  }[];
  powerUps: PowerUp[];
  bossUnlocked: boolean;
  boss: {
    id: BossId;
    name: string;
    minionName: string;
    signature: string;
    hpPercent: number;
    phase: 1 | 2 | 3;
    phaseLabel: string;
    generatorsDestroyed: number;
    shieldUp: boolean;
  } | null;
  toasts: Toast[];
  status: "playing" | "victory" | "defeated";
  /** Current hero can fly (Tank / Tech Hero). */
  canFly: boolean;
  /** Flight is currently toggled on. */
  flying: boolean;
  /** Current altitude in world units. */
  altitude: number;
  /** Seconds remaining on the "cannot fly" notice (0 = hidden). */
  flightNotice: number;
  combo: number;
  comboTier: number;
  comboTimer: number;
  level: number;
  xp: number;
  xpToNext: number;
  skillPoints: number;
  switchReady: boolean;
  switchCooldown: number;
  /** Dodge roll is available (off cooldown and not mid-roll). */
  dodgeReady: boolean;
  /** Seconds until the dodge roll is available again. */
  dodgeCooldown: number;
  secondHero: HeroId | null;
  damageNumbers: DamageNumber[];
  hazards: Hazard[];
  minimap: MinimapState;
  /** Optional rescue-cage summary for the HUD (present only when cages exist). */
  cages?: {
    /** Total caged civilians in the current run. */
    total: number;
    /** Cages broken so far. */
    broken: number;
    /** Cages still intact. */
    remaining: number;
  };
}

export interface World {
  width: number;
  height: number;
  hero: HeroKit;
  player: Player;
  enemies: Enemy[];
  civilians: Civilian[];
  projectiles: Projectile[];
  effects: Effect[];
  boss: Boss | null;
  wave: number;
  totalWaves: number;
  waveSpawned: number;
  waveTotal: number;
  spawnTimer: number;
  questProgress: Record<string, number>;
  powerUps: PowerUpId[];
  toasts: Toast[];
  status: "playing" | "victory" | "defeated";
  time: number;
  nextId: number;
  nextToastId: number;
  bossUnlocked: boolean;
  bossDefeated: boolean;
  combo: { count: number; timer: number; tier: number };
  damageNumbers: DamageNumber[];
  hazards: Hazard[];
  progress: Progress;
  secondHero: HeroId | null;
  switchCooldown: number;
  runStartTime: number;
  mode: GameMode;
}
