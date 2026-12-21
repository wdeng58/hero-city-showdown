import { findOpenGroundGuaranteed } from "@/game/collision";
import type { Enemy, Hazard, World } from "@/game/types";

/**
 * Environmental hazards scattered across the city arena: exploding cars,
 * falling-debris zones and electrified puddles. They are placed at fixed,
 * deterministic world coordinates on open ground and only ever damage
 * enemies — the hero is never hurt by a hazard.
 *
 * Each hazard cycles through three states:
 *   idle      → armed=false, cooldown>0 (recharging after a trigger)
 *   armed     → armed=true,  timer>0 (fuse / fall countdown running)
 *   detonate  → timer hits 0: damage every enemy inside, then back to idle
 *
 * A puddle is a persistent electrified zone: it stays armed and ticks damage
 * to enemies standing in it, with a short internal cooldown between shocks.
 */

export type HazardKind = Hazard["kind"];

/** Seconds a car fuse burns once an enemy steps into range. */
const CAR_FUSE = 0.9;
/** Seconds debris hangs before it slams down. */
const DEBRIS_FALL = 1.1;
/** Seconds a puddle stays charged before it needs to re-arm. */
const PUDDLE_CHARGE = 4;
/** Seconds between puddle shock ticks while an enemy stands in it. */
const PUDDLE_TICK = 0.6;
/** Seconds a hazard rests before it can be triggered again. */
const HAZARD_REST = 3.5;

/** Damage each hazard deals to every enemy caught inside its radius. */
const HAZARD_DAMAGE: Record<HazardKind, number> = {
  car: 60,
  debris: 45,
  puddle: 14,
};

/** Trigger radius (world px) for each hazard kind. */
const HAZARD_RADIUS: Record<HazardKind, number> = {
  car: 70,
  debris: 64,
  puddle: 58,
};

/**
 * Fixed hazard layout. Coordinates are world px on the 1280x720 plane; each is
 * snapped to guaranteed open ground so a hazard never sits inside a building.
 */
const HAZARD_SEEDS: { kind: HazardKind; x: number; y: number }[] = [
  { kind: "car", x: 300, y: 360 },
  { kind: "car", x: 980, y: 360 },
  { kind: "debris", x: 640, y: 200 },
  { kind: "debris", x: 640, y: 520 },
  { kind: "puddle", x: 420, y: 540 },
  { kind: "puddle", x: 860, y: 180 },
];

/**
 * Per-hazard shock accumulator for puddles, keyed by hazard id. Kept outside
 * the serializable `Hazard` shape so the world stays plain data.
 */
const puddleTick = new Map<number, number>();

/** Build the deterministic hazard set for a fresh run. */
export function createHazards(): Hazard[] {
  puddleTick.clear();
  return HAZARD_SEEDS.map((seed, index) => {
    const open = findOpenGroundGuaranteed(
      seed.x,
      seed.y,
      HAZARD_RADIUS[seed.kind],
    );
    const id = index + 1;
    if (seed.kind === "puddle") {
      puddleTick.set(id, PUDDLE_TICK);
    }
    return {
      id,
      kind: seed.kind,
      x: open.x,
      y: open.y,
      radius: HAZARD_RADIUS[seed.kind],
      timer: seed.kind === "puddle" ? PUDDLE_CHARGE : 0,
      armed: seed.kind === "puddle",
      cooldown: 0,
    };
  });
}

/** Human-readable label for a hazard kind, for HUD / legend use. */
export function hazardLabel(kind: HazardKind): string {
  switch (kind) {
    case "car":
      return "Exploding car";
    case "debris":
      return "Falling debris";
    case "puddle":
      return "Electrified puddle";
  }
}

function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(ax - bx, ay - by);
}

/** Whether any living enemy is inside a hazard's trigger radius. */
function enemyInRange(world: World, hazard: Hazard): boolean {
  for (const enemy of world.enemies) {
    if (
      dist(hazard.x, hazard.y, enemy.x, enemy.y) <=
      hazard.radius + enemy.radius
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Apply hazard damage to every enemy inside the radius. Uses the world's
 * `killEnemy` reward hook so quest progress, XP and effects still fire.
 */
function damageEnemiesInHazard(
  world: World,
  hazard: Hazard,
  amount: number,
  onKill: (enemy: Enemy) => void,
): void {
  for (const enemy of [...world.enemies]) {
    if (
      dist(hazard.x, hazard.y, enemy.x, enemy.y) <=
      hazard.radius + enemy.radius
    ) {
      enemy.hp -= amount;
      enemy.hitFlash = 0.18;
      if (enemy.hp <= 0) onKill(enemy);
    }
  }
}

/**
 * Advance every hazard one frame. `onKill` is the engine's `killEnemy` so a
 * hazard kill credits quests and XP exactly like a player kill.
 */
export function stepHazards(
  world: World,
  dt: number,
  onKill: (enemy: Enemy) => void,
): void {
  for (const hazard of world.hazards) {
    if (hazard.cooldown > 0) {
      hazard.cooldown = Math.max(0, hazard.cooldown - dt);
      hazard.armed = false;
      continue;
    }

    if (hazard.kind === "puddle") {
      // Persistent electrified zone: stays armed while charged, shocks on a
      // short tick whenever an enemy stands in it. `timer` counts the charge
      // window down; a separate tick accumulator paces the shocks.
      hazard.armed = true;
      hazard.timer -= dt;
      puddleTick.set(hazard.id, (puddleTick.get(hazard.id) ?? 0) - dt);
      if ((puddleTick.get(hazard.id) ?? 0) <= 0) {
        puddleTick.set(hazard.id, PUDDLE_TICK);
        if (enemyInRange(world, hazard)) {
          damageEnemiesInHazard(world, hazard, HAZARD_DAMAGE.puddle, onKill);
        }
      }
      if (hazard.timer <= 0) {
        hazard.armed = false;
        hazard.cooldown = HAZARD_REST;
      }
      continue;
    }

    if (!hazard.armed) {
      // Idle: arm the moment an enemy wanders into range.
      if (enemyInRange(world, hazard)) {
        hazard.armed = true;
        hazard.timer = hazard.kind === "car" ? CAR_FUSE : DEBRIS_FALL;
      }
      continue;
    }

    // Armed: count the fuse / fall down, then detonate.
    hazard.timer -= dt;
    if (hazard.timer <= 0) {
      damageEnemiesInHazard(world, hazard, HAZARD_DAMAGE[hazard.kind], onKill);
      hazard.armed = false;
      hazard.timer = 0;
      hazard.cooldown = HAZARD_REST;
    }
  }
}
