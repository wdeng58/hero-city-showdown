/**
 * City layout data for the 3D arena.
 *
 * The gameplay world is a 1280x720 top-down plane (engine.ts). The 3D scene
 * maps world x -> 3D x and world y -> 3D z, so the play area is a 128x72 unit
 * city block. Everything here is static layout data; the renderer turns it into
 * meshes and the camera follows the hero across it.
 */

export const CITY_SCALE = 0.1;
export const CITY_WIDTH = 128;
export const CITY_DEPTH = 72;

/**
 * Uniform scale applied to every character figure (hero, minions, drones,
 * civilians, Dr. Dread, generators). The city block is 128x72 scene units, so
 * a 1:1 figure would be ~2 units tall — taller than the 3-unit sidewalks are
 * wide. At 0.5 a hero stands ~1 unit tall, which reads correctly against the
 * 8-unit streets and 40-60 unit towers while keeping the camera framing.
 */
export const FIGURE_SCALE = 0.5;

/** Playable block bounds in 3D units (matches engine clamp of 24px). */
export const PLAY_BOUNDS = {
  minX: -CITY_WIDTH / 2 + 2.4,
  maxX: CITY_WIDTH / 2 - 2.4,
  minZ: -CITY_DEPTH / 2 + 2.4,
  maxZ: CITY_DEPTH / 2 - 2.4,
};

export const SIDEWALK_WIDTH = 3;
export const CURB_HEIGHT = 0.2;
export const STREET_WIDTH = 8;

export interface BuildingSpec {
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  /** Window light color: cyan or magenta neon. */
  tint: "cyan" | "magenta";
  /** Rooftop antenna / hvac silhouette. */
  roof: "antenna" | "hvac" | "both" | "none";
}

export interface PropSpec {
  kind: "lamp" | "hydrant" | "planter" | "car" | "bollard";
  x: number;
  z: number;
  rotation: number;
}

function building(
  x: number,
  z: number,
  width: number,
  depth: number,
  height: number,
  tint: BuildingSpec["tint"],
  roof: BuildingSpec["roof"],
): BuildingSpec {
  return { x, z, width, depth, height, tint, roof };
}

/**
 * Skyscrapers ring the playable block. The tallest towers sit at the far
 * perimeter so the arena reads as a canyon; mid-rise blocks line the sides.
 */
export const BUILDINGS: BuildingSpec[] = [
  // Far wall (north, -z) — tallest skyline
  building(-46, -46, 16, 14, 58, "cyan", "antenna"),
  building(-26, -48, 14, 16, 44, "magenta", "hvac"),
  building(-6, -47, 15, 15, 62, "cyan", "both"),
  building(14, -48, 14, 16, 40, "magenta", "hvac"),
  building(34, -46, 16, 14, 54, "cyan", "antenna"),
  building(52, -47, 12, 14, 36, "magenta", "none"),

  // Near wall (south, +z) — behind the camera start, still visible when turning
  building(-44, 46, 15, 14, 38, "magenta", "hvac"),
  building(-24, 48, 14, 15, 50, "cyan", "antenna"),
  building(-2, 47, 16, 14, 34, "magenta", "none"),
  building(20, 48, 14, 15, 46, "cyan", "both"),
  building(42, 46, 16, 14, 56, "magenta", "antenna"),

  // West wall (-x)
  building(-52, -22, 14, 16, 48, "cyan", "hvac"),
  building(-53, 0, 15, 15, 60, "magenta", "antenna"),
  building(-52, 22, 14, 16, 42, "cyan", "none"),

  // East wall (+x)
  building(52, -22, 14, 16, 44, "magenta", "both"),
  building(53, 0, 15, 15, 58, "cyan", "antenna"),
  building(52, 22, 14, 16, 50, "magenta", "hvac"),
];

/** Street lamps line the sidewalks; hydrants, planters and cars dress the curb. */
export const PROPS: PropSpec[] = [
  { kind: "lamp", x: -34, z: -30, rotation: 0 },
  { kind: "lamp", x: -12, z: -30, rotation: 0 },
  { kind: "lamp", x: 12, z: -30, rotation: 0 },
  { kind: "lamp", x: 34, z: -30, rotation: 0 },
  { kind: "lamp", x: -34, z: 30, rotation: Math.PI },
  { kind: "lamp", x: -12, z: 30, rotation: Math.PI },
  { kind: "lamp", x: 12, z: 30, rotation: Math.PI },
  { kind: "lamp", x: 34, z: 30, rotation: Math.PI },
  { kind: "lamp", x: -38, z: -12, rotation: Math.PI / 2 },
  { kind: "lamp", x: -38, z: 12, rotation: Math.PI / 2 },
  { kind: "lamp", x: 38, z: -12, rotation: -Math.PI / 2 },
  { kind: "lamp", x: 38, z: 12, rotation: -Math.PI / 2 },

  { kind: "hydrant", x: -20, z: -31, rotation: 0 },
  { kind: "hydrant", x: 24, z: 31, rotation: 0 },
  { kind: "hydrant", x: -39, z: 4, rotation: 0 },

  { kind: "planter", x: -30, z: -31, rotation: 0 },
  { kind: "planter", x: 0, z: -31, rotation: 0 },
  { kind: "planter", x: 30, z: -31, rotation: 0 },
  { kind: "planter", x: -30, z: 31, rotation: 0 },
  { kind: "planter", x: 0, z: 31, rotation: 0 },
  { kind: "planter", x: 30, z: 31, rotation: 0 },

  { kind: "car", x: -44, z: -18, rotation: Math.PI / 2 },
  { kind: "car", x: -44, z: 8, rotation: Math.PI / 2 },
  { kind: "car", x: 44, z: -8, rotation: -Math.PI / 2 },
  { kind: "car", x: 44, z: 18, rotation: -Math.PI / 2 },

  { kind: "bollard", x: -36, z: -36, rotation: 0 },
  { kind: "bollard", x: -18, z: -36, rotation: 0 },
  { kind: "bollard", x: 0, z: -36, rotation: 0 },
  { kind: "bollard", x: 18, z: -36, rotation: 0 },
  { kind: "bollard", x: 36, z: -36, rotation: 0 },
  { kind: "bollard", x: -36, z: 36, rotation: 0 },
  { kind: "bollard", x: -18, z: 36, rotation: 0 },
  { kind: "bollard", x: 0, z: 36, rotation: 0 },
  { kind: "bollard", x: 18, z: 36, rotation: 0 },
  { kind: "bollard", x: 36, z: 36, rotation: 0 },
];

/** Dashed lane markings down the central avenue (world x = 0). */
export const LANE_MARKS: { x: number; z: number }[] = Array.from(
  { length: 15 },
  (_, i) => ({ x: 0, z: -CITY_DEPTH / 2 + 3 + i * 4.6 }),
);

/** Crosswalk stripes at the north and south intersections. */
export const CROSSWALKS: { x: number; z: number }[] = [
  ...Array.from({ length: 7 }, (_, i) => ({
    x: -3 + i,
    z: -CITY_DEPTH / 2 + 1.6,
  })),
  ...Array.from({ length: 7 }, (_, i) => ({
    x: -3 + i,
    z: CITY_DEPTH / 2 - 1.6,
  })),
];

/** Map a gameplay world coordinate (px) to 3D scene units. */
export function worldToScene(x: number, y: number): { x: number; z: number } {
  return {
    x: (x - 640) * CITY_SCALE,
    z: (y - 360) * CITY_SCALE,
  };
}

/**
 * Map a gameplay world distance (px) to 3D scene units. Use this for radii,
 * reach and effect sizes so they stay consistent with `worldToScene`.
 */
export function worldToSceneLength(length: number): number {
  return length * CITY_SCALE;
}

/**
 * Map a 3D scene coordinate back to the gameplay world (px). This is the exact
 * inverse of `worldToScene`, so layout data authored in scene units can be
 * projected into the 1280x720 world the player, enemies and civilians use.
 */
export function sceneToWorld(x: number, z: number): { x: number; y: number } {
  return {
    x: x / CITY_SCALE + 640,
    y: z / CITY_SCALE + 360,
  };
}

/**
 * Axis-aligned footprint of a building in gameplay world coordinates (px).
 * `x`/`y` is the center, `halfWidth`/`halfHeight` the half extents along the
 * world x and y axes. Used for collision and open-ground placement.
 */
export interface BuildingFootprint {
  x: number;
  y: number;
  halfWidth: number;
  halfHeight: number;
}

/**
 * Extra padding (world px) added around every building footprint so characters
 * stop just short of the facade instead of clipping into it.
 */
export const BUILDING_COLLISION_MARGIN = 2;

/**
 * World-space footprints derived from `BUILDINGS`. Each spec is authored in 3D
 * scene units, so the center is projected through `sceneToWorld` and the half
 * extents are scaled by `1 / CITY_SCALE`. Deriving here keeps the collision
 * data locked to the rendered geometry — it cannot drift from `BUILDINGS`.
 */
export const BUILDING_FOOTPRINTS: BuildingFootprint[] = BUILDINGS.map(
  (spec) => {
    const center = sceneToWorld(spec.x, spec.z);
    return {
      x: center.x,
      y: center.y,
      halfWidth: spec.width / 2 / CITY_SCALE,
      halfHeight: spec.depth / 2 / CITY_SCALE,
    };
  },
);
