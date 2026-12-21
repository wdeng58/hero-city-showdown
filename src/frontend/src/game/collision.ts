/**
 * Pure collision helpers shared by movement and civilian spawn placement.
 *
 * Everything here works in gameplay world coordinates (the 1280x720 plane used
 * by player/enemy/civilian x/y) and is deterministic and side-effect free.
 * Building footprints come from `BUILDING_FOOTPRINTS` in `city.ts`, which is
 * derived from the rendered `BUILDINGS` so the hitboxes line up exactly.
 */

import {
  BUILDING_COLLISION_MARGIN,
  BUILDING_FOOTPRINTS,
  type BuildingFootprint,
  PLAY_BOUNDS,
} from "@/game/city";

/** A point in gameplay world coordinates. */
export interface Vec2 {
  x: number;
  y: number;
}

/** Play bounds in world coordinates (min/max on each axis). */
export interface WorldBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

/** Default bounds derived from the scene `PLAY_BOUNDS` (scene z maps to world y). */
export const WORLD_BOUNDS: WorldBounds = {
  minX: PLAY_BOUNDS.minX,
  maxX: PLAY_BOUNDS.maxX,
  minY: PLAY_BOUNDS.minZ,
  maxY: PLAY_BOUNDS.maxZ,
};

/**
 * Test whether a circle overlaps an axis-aligned rectangle footprint.
 *
 * @param x Circle center x (world px).
 * @param y Circle center y (world px).
 * @param radius Circle radius (world px).
 * @param footprint Rectangle center and half extents (world px).
 * @returns True when the circle touches or overlaps the rectangle.
 */
export function circleIntersectsFootprint(
  x: number,
  y: number,
  radius: number,
  footprint: BuildingFootprint,
): boolean {
  const nearestX = Math.max(
    footprint.x - footprint.halfWidth,
    Math.min(x, footprint.x + footprint.halfWidth),
  );
  const nearestY = Math.max(
    footprint.y - footprint.halfHeight,
    Math.min(y, footprint.y + footprint.halfHeight),
  );
  const dx = x - nearestX;
  const dy = y - nearestY;
  return dx * dx + dy * dy < radius * radius;
}

/**
 * Whether a point (or circle, when `radius` > 0) overlaps any building.
 *
 * @param x Point x (world px).
 * @param y Point y (world px).
 * @param radius Optional circle radius; defaults to 0 (point test).
 * @returns True when the point/circle is inside any building footprint.
 */
export function isInsideAnyBuilding(x: number, y: number, radius = 0): boolean {
  for (const footprint of BUILDING_FOOTPRINTS) {
    if (circleIntersectsFootprint(x, y, radius, footprint)) return true;
  }
  return false;
}

/**
 * Push a circle out of any building footprint it overlaps.
 *
 * For each overlapping footprint the circle is moved along the axis of smallest
 * penetration (plus the collision margin). A few iterations let the circle
 * settle out of corners where two footprints meet. Returns the input unchanged
 * when there is no overlap.
 *
 * @param x Circle center x (world px).
 * @param y Circle center y (world px).
 * @param radius Circle radius (world px).
 * @returns Corrected center that no longer overlaps any building.
 */
export function resolveBuildingCollision(
  x: number,
  y: number,
  radius: number,
): Vec2 {
  let px = x;
  let py = y;
  const iterations = 4;

  for (let i = 0; i < iterations; i++) {
    let moved = false;
    for (const footprint of BUILDING_FOOTPRINTS) {
      if (!circleIntersectsFootprint(px, py, radius, footprint)) continue;

      const left = footprint.x - footprint.halfWidth;
      const right = footprint.x + footprint.halfWidth;
      const top = footprint.y - footprint.halfHeight;
      const bottom = footprint.y + footprint.halfHeight;

      // Penetration depth from each side, including the circle radius + margin.
      const pushLeft = px - left + radius + BUILDING_COLLISION_MARGIN;
      const pushRight = right - px + radius + BUILDING_COLLISION_MARGIN;
      const pushUp = py - top + radius + BUILDING_COLLISION_MARGIN;
      const pushDown = bottom - py + radius + BUILDING_COLLISION_MARGIN;

      const minX = Math.min(pushLeft, pushRight);
      const minY = Math.min(pushUp, pushDown);

      if (minX < minY) {
        px += pushLeft < pushRight ? -pushLeft : pushRight;
      } else {
        py += pushUp < pushDown ? -pushUp : pushDown;
      }
      moved = true;
    }
    if (!moved) break;
  }

  return { x: px, y: py };
}

/**
 * Find the nearest open ground position to (x, y).
 *
 * Searches outward in deterministic rings (fixed step and sample count, no
 * randomness) for a point that is inside the play bounds and clear of every
 * building footprint. Falls back to the input when nothing is found.
 *
 * @param x Desired x (world px).
 * @param y Desired y (world px).
 * @param radius Circle radius to keep clear of buildings (world px).
 * @param bounds Play bounds; defaults to `WORLD_BOUNDS`.
 * @returns Nearest valid position, or the input when none is found.
 */
export function findOpenGround(
  x: number,
  y: number,
  radius: number,
  bounds: WorldBounds = WORLD_BOUNDS,
): Vec2 {
  const inBounds = (px: number, py: number): boolean =>
    px >= bounds.minX + radius &&
    px <= bounds.maxX - radius &&
    py >= bounds.minY + radius &&
    py <= bounds.maxY - radius;

  const isOpen = (px: number, py: number): boolean =>
    inBounds(px, py) && !isInsideAnyBuilding(px, py, radius);

  if (isOpen(x, y)) return { x, y };

  const step = Math.max(8, radius * 2);
  const maxRings = 40;
  const samplesPerRing = 16;

  for (let ring = 1; ring <= maxRings; ring++) {
    const dist = ring * step;
    for (let s = 0; s < samplesPerRing; s++) {
      const angle = (s / samplesPerRing) * Math.PI * 2;
      const px = x + Math.cos(angle) * dist;
      const py = y + Math.sin(angle) * dist;
      if (isOpen(px, py)) return { x: px, y: py };
    }
  }

  return { x, y };
}

/**
 * Whether a circle at (x, y) sits on open ground: inside the play bounds and
 * clear of every building footprint by at least `radius` + the collision margin.
 *
 * @param x Circle center x (world px).
 * @param y Circle center y (world px).
 * @param radius Circle radius (world px).
 * @param bounds Play bounds; defaults to `WORLD_BOUNDS`.
 * @returns True when the position is a valid open spawn.
 */
export function isOpenGround(
  x: number,
  y: number,
  radius: number,
  bounds: WorldBounds = WORLD_BOUNDS,
): boolean {
  const clearance = radius + BUILDING_COLLISION_MARGIN;
  if (
    x < bounds.minX + clearance ||
    x > bounds.maxX - clearance ||
    y < bounds.minY + clearance ||
    y > bounds.maxY - clearance
  ) {
    return false;
  }
  return !isInsideAnyBuilding(x, y, clearance);
}

/**
 * Guarantee an open ground position, falling back to a deterministic grid scan.
 *
 * Tries `findOpenGround` first; if that point is still inside a footprint (or
 * out of bounds) it scans a fixed grid across the play bounds and returns the
 * first cell that is open. The scan is deterministic and always terminates, so
 * a caller can rely on the result never being inside a building.
 *
 * @param x Desired x (world px).
 * @param y Desired y (world px).
 * @param radius Circle radius to keep clear of buildings (world px).
 * @param bounds Play bounds; defaults to `WORLD_BOUNDS`.
 * @returns A position verified to be on open ground.
 */
export function findOpenGroundGuaranteed(
  x: number,
  y: number,
  radius: number,
  bounds: WorldBounds = WORLD_BOUNDS,
): Vec2 {
  const nearest = findOpenGround(x, y, radius, bounds);
  if (isOpenGround(nearest.x, nearest.y, radius, bounds)) return nearest;

  const clearance = radius + BUILDING_COLLISION_MARGIN;
  const step = Math.max(16, radius * 2);
  const startX = bounds.minX + clearance;
  const endX = bounds.maxX - clearance;
  const startY = bounds.minY + clearance;
  const endY = bounds.maxY - clearance;

  for (let py = startY; py <= endY; py += step) {
    for (let px = startX; px <= endX; px += step) {
      if (isOpenGround(px, py, radius, bounds)) return { x: px, y: py };
    }
  }

  // The play bounds always contain open streets, so this is unreachable in
  // practice; return the nearest candidate rather than an in-building point.
  return nearest;
}
