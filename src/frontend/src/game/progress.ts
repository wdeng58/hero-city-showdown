import { getSkillNode } from "@/game/skillTree";
import type { HeroId } from "@/game/types";

export interface HeroProgress {
  xp: number;
  level: number;
  skillPoints: number;
  chosenSkills: string[];
}

export type GameMode = "campaign" | "survival" | "bossRush";

export interface Progress {
  version: 1;
  heroes: Record<HeroId, HeroProgress>;
  unlockedPowerUps: string[];
  bestTimes: {
    campaign: number | null;
    survival: number | null;
    bossRush: number | null;
  };
  lastHero: HeroId | null;
  secondHero: HeroId | null;
}

export const STORAGE_KEY = "herocity.progress";

export const XP_PER_LEVEL = 100;

export const HERO_IDS: HeroId[] = [
  "speedster",
  "tank",
  "blaster",
  "tech",
  "frostbite",
  "shade",
];

function isHeroId(value: unknown): value is HeroId {
  return typeof value === "string" && (HERO_IDS as string[]).includes(value);
}

function emptyHero(): HeroProgress {
  return { xp: 0, level: 1, skillPoints: 0, chosenSkills: [] };
}

export function createEmptyProgress(): Progress {
  const heroes = {} as Record<HeroId, HeroProgress>;
  for (const id of HERO_IDS) heroes[id] = emptyHero();
  return {
    version: 1,
    heroes,
    unlockedPowerUps: [],
    bestTimes: { campaign: null, survival: null, bossRush: null },
    lastHero: null,
    secondHero: null,
  };
}

/** XP required to advance from `level` to `level + 1`. */
export function xpForLevel(_level: number): number {
  return XP_PER_LEVEL;
}

/** Total XP needed to reach `level` from level 1. */
function totalXpForLevel(level: number): number {
  return Math.max(0, level - 1) * XP_PER_LEVEL;
}

export function levelFromXp(xp: number): number {
  return Math.floor(Math.max(0, xp) / XP_PER_LEVEL) + 1;
}

/**
 * Skill points a hero has earned: one per level gained past level 1. This is
 * the single source of truth for how many points exist, so a spent point can
 * never be resurrected by a stale snapshot.
 */
function earnedSkillPoints(level: number): number {
  return Math.max(0, level - 1);
}

/**
 * Reconcile a hero's available skill points from its level and chosen nodes:
 * earned points minus points already spent. Clamped at zero so older or
 * partial records stay valid.
 */
function reconcileSkillPoints(level: number, chosenSkills: string[]): number {
  return Math.max(0, earnedSkillPoints(level) - chosenSkills.length);
}

function sanitizeHero(raw: unknown): HeroProgress {
  const base = emptyHero();
  if (!raw || typeof raw !== "object") return base;
  const record = raw as Record<string, unknown>;
  const xp =
    typeof record.xp === "number" && Number.isFinite(record.xp)
      ? Math.max(0, record.xp)
      : 0;
  const level =
    typeof record.level === "number" && Number.isFinite(record.level)
      ? Math.max(1, Math.floor(record.level))
      : levelFromXp(xp);
  const chosenSkills = Array.isArray(record.chosenSkills)
    ? record.chosenSkills.filter((id): id is string => typeof id === "string")
    : [];
  // Derive available points from level and chosen nodes rather than trusting a
  // stored counter, so a spent point is never re-granted on reload.
  const skillPoints = reconcileSkillPoints(level, chosenSkills);
  return { xp, level, skillPoints, chosenSkills };
}

function sanitizeTime(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value >= 0
    ? value
    : null;
}

function sanitizeProgress(raw: unknown): Progress {
  const empty = createEmptyProgress();
  if (!raw || typeof raw !== "object") return empty;
  const record = raw as Record<string, unknown>;

  const heroes = {} as Record<HeroId, HeroProgress>;
  const rawHeroes =
    record.heroes && typeof record.heroes === "object"
      ? (record.heroes as Record<string, unknown>)
      : {};
  for (const id of HERO_IDS) heroes[id] = sanitizeHero(rawHeroes[id]);

  const unlockedPowerUps = Array.isArray(record.unlockedPowerUps)
    ? record.unlockedPowerUps.filter(
        (id): id is string => typeof id === "string",
      )
    : [];

  const rawTimes =
    record.bestTimes && typeof record.bestTimes === "object"
      ? (record.bestTimes as Record<string, unknown>)
      : {};
  const bestTimes = {
    campaign: sanitizeTime(rawTimes.campaign),
    survival: sanitizeTime(rawTimes.survival),
    bossRush: sanitizeTime(rawTimes.bossRush),
  };

  const lastHero = isHeroId(record.lastHero) ? record.lastHero : null;
  const secondHero = isHeroId(record.secondHero) ? record.secondHero : null;

  return {
    version: 1,
    heroes,
    unlockedPowerUps,
    bestTimes,
    lastHero,
    secondHero,
  };
}

export function loadProgress(): Progress {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createEmptyProgress();
    return sanitizeProgress(JSON.parse(raw));
  } catch {
    return createEmptyProgress();
  }
}

export function saveProgress(progress: Progress): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Storage may be unavailable (private mode); progress stays in memory.
  }
}

/**
 * Merge `patch` into the latest stored progress and write it back, so a save
 * made from a stale snapshot (e.g. a skill pick while the engine has already
 * banked XP) never overwrites newer data. Hero records are merged per hero and
 * their chosen skills are unioned; the hero pair is taken from `patch` only when
 * it is present. Returns the freshly stored progress.
 */
export function mergeProgress(patch: Progress): Progress {
  const stored = loadProgress();
  const heroes = {} as Record<HeroId, HeroProgress>;
  for (const id of HERO_IDS) {
    const base = stored.heroes[id];
    const next = patch.heroes[id];
    const level = Math.max(base.level, next.level);
    const chosenSkills = Array.from(
      new Set([...base.chosenSkills, ...next.chosenSkills]),
    );
    heroes[id] = {
      xp: Math.max(base.xp, next.xp),
      level,
      // Reconcile from level and chosen nodes so a spent point is never
      // resurrected by maxing a stale counter from either snapshot.
      skillPoints: reconcileSkillPoints(level, chosenSkills),
      chosenSkills,
    };
  }
  const merged: Progress = {
    version: 1,
    heroes,
    unlockedPowerUps: Array.from(
      new Set([...stored.unlockedPowerUps, ...patch.unlockedPowerUps]),
    ),
    bestTimes: {
      campaign: minTime(stored.bestTimes.campaign, patch.bestTimes.campaign),
      survival: minTime(stored.bestTimes.survival, patch.bestTimes.survival),
      bossRush: minTime(stored.bestTimes.bossRush, patch.bestTimes.bossRush),
    },
    lastHero: patch.lastHero ?? stored.lastHero,
    secondHero: patch.secondHero ?? stored.secondHero,
  };
  saveProgress(merged);
  return merged;
}

function minTime(a: number | null, b: number | null): number | null {
  if (a === null) return b;
  if (b === null) return a;
  return Math.min(a, b);
}

export function addXp(
  progress: Progress,
  heroId: HeroId,
  amount: number,
): { progress: Progress; levelsGained: number } {
  if (!Number.isFinite(amount) || amount <= 0) {
    return { progress, levelsGained: 0 };
  }
  const current = progress.heroes[heroId];
  const nextXp = current.xp + amount;
  const nextLevel = levelFromXp(nextXp);
  const levelsGained = Math.max(0, nextLevel - current.level);
  const updated: HeroProgress = {
    ...current,
    xp: nextXp,
    level: nextLevel,
    // Reconcile so earned points minus spent nodes stays exact.
    skillPoints: reconcileSkillPoints(nextLevel, current.chosenSkills),
  };
  return {
    progress: {
      ...progress,
      heroes: { ...progress.heroes, [heroId]: updated },
    },
    levelsGained,
  };
}

export function chooseSkill(
  progress: Progress,
  heroId: HeroId,
  nodeId: string,
): Progress {
  const current = progress.heroes[heroId];
  if (current.skillPoints <= 0) return progress;
  if (current.chosenSkills.includes(nodeId)) return progress;
  const found = getSkillNode(heroId, nodeId);
  if (!found) return progress;
  if (current.level < found.levelRequired) return progress;
  const chosenSkills = [...current.chosenSkills, nodeId];
  const updated: HeroProgress = {
    ...current,
    // Reconcile so the spent point is deducted exactly once.
    skillPoints: reconcileSkillPoints(current.level, chosenSkills),
    chosenSkills,
  };
  return {
    ...progress,
    heroes: { ...progress.heroes, [heroId]: updated },
  };
}

export function unlockPowerUp(progress: Progress, powerUpId: string): Progress {
  if (progress.unlockedPowerUps.includes(powerUpId)) return progress;
  return {
    ...progress,
    unlockedPowerUps: [...progress.unlockedPowerUps, powerUpId],
  };
}

export function recordBestTime(
  progress: Progress,
  mode: GameMode,
  seconds: number,
): Progress {
  if (!Number.isFinite(seconds) || seconds < 0) return progress;
  const previous = progress.bestTimes[mode];
  if (previous !== null && previous <= seconds) return progress;
  return {
    ...progress,
    bestTimes: { ...progress.bestTimes, [mode]: seconds },
  };
}

/**
 * A partner hero that differs from `primary`: the first roster hero that is not
 * the primary. Every run needs two heroes so F can switch mid-run.
 */
export function partnerHeroFor(primary: HeroId): HeroId {
  return HERO_IDS.find((id) => id !== primary) ?? HERO_IDS[0];
}

export function setHeroPair(
  progress: Progress,
  primary: HeroId,
  secondary: HeroId,
): Progress {
  return { ...progress, lastHero: primary, secondHero: secondary };
}

export function resetProgress(): Progress {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Storage may be unavailable; still return a fresh in-memory progress.
  }
  return createEmptyProgress();
}

/** Total XP accumulated at the start of `level` (level 1 = 0). */
export function xpFloorForLevel(level: number): number {
  return totalXpForLevel(level);
}
