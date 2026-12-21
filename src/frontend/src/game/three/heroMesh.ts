import { FIGURE_SCALE, worldToScene, worldToSceneLength } from "@/game/city";
import {
  CYAN,
  HERO_TOKENS,
  MAGENTA,
  TANK_GOLD,
  WARNING,
  boxGeo,
  capsuleGeo,
  coneGeo,
  cssColor,
  cylinderGeo,
  figureMaterial,
  glow,
  sphereGeo,
  tokenColor,
  torusGeo,
} from "@/game/three/materials";
const ICE_WHITE = "oklch(0.95 0.05 220)";
const SHADE_EDGE = "oklch(0.7 0.2 305)";
const SKIN = "oklch(0.72 0.05 60)";
const SUIT_DARK = "oklch(0.22 0.03 268)";
const SUIT_DARKER = "oklch(0.16 0.02 268)";

import type { SceneRegistry } from "@/game/three/registry";
import type { AttackAnim, HeroId, Player } from "@/game/types";
import {
  ConeGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  type MeshStandardMaterial,
  RingGeometry,
  TorusGeometry,
} from "three";

/**
 * The player hero figure — a 7.5-head articulated humanoid authored at 1.80u
 * (so FIGURE_SCALE = 0.5 and every camera constant stay valid). Limbs are
 * nested joint groups (shoulder→elbow→wrist, hip→knee→ankle) so the walk cycle
 * and attack poses rotate about real joints. Each hero layers costume detail
 * (armor, cloth, belts, boots, gloves, pads, capes, insignia) in its identity
 * color, resolved through `tokenColor`/`HERO_TOKENS` — never hardcoded.
 *
 * Geometry and materials come from the shared caches in `materials.ts`; only
 * the per-rig effect materials (ring, flash, ability ring, aura) are owned and
 * disposed on detach.
 *
 * Animation is procedural and shared with the hero-select showcase through
 * `HeroRig` + `animateHeroRig`: eased multi-joint articulation (hips, spine,
 * shoulders, elbows, knees, head), anticipation/follow-through on attacks and
 * damped secondary motion on capes, scarves and the drone. Gameplay timing
 * (attack durations, walk cadence) is owned by engine.ts and never changed
 * here — only the shape of the motion.
 */

/** Joint groups + secondary-motion parts shared by the arena and showcase rigs. */
export interface HeroRig {
  root: Group;
  body: Group;
  /** Upper-torso group (spine bend + counter-rotation). */
  torso: Group;
  /** Head group (micro-turn + hit snap). */
  head: Group;
  armL: Group;
  armR: Group;
  legL: Group;
  legR: Group;
  elbowL: Group;
  elbowR: Group;
  kneeL: Group;
  kneeR: Group;
  /** Ankle groups (foot plant counter-rotation). */
  ankleL: Group;
  ankleR: Group;
  /** Wrist groups (whip follow-through). */
  wristL: Group;
  wristR: Group;
  /** Secondary-motion parts (null when the hero has none). */
  cape: Group | null;
  scarf: Group | null;
  drone: Group | null;
  /** Per-hero silhouette widths, used to scale gait amplitude. */
  widths: HeroWidths;
}

export interface HeroWidths {
  shoulder: number;
  hip: number;
  chestR: number;
  waistR: number;
  hipR: number;
}

/** Arena-only effect meshes layered on top of the shared rig. */
interface HeroEffects {
  ring: Mesh;
  ringMat: MeshStandardMaterial;
  flash: Mesh;
  flashMat: MeshStandardMaterial;
  abilityRing: Mesh;
  abilityRingMat: MeshStandardMaterial;
  aura: Mesh;
  auraMat: MeshStandardMaterial;
}

interface ArenaRig {
  rig: HeroRig;
  effects: HeroEffects;
  bodyMats: MeshStandardMaterial[];
  anim: HeroAnimState;
}

function heroColor(id: HeroId): string {
  const entry = HERO_TOKENS[id];
  return tokenColor(entry.token, entry.fallback);
}

/** Add a mesh to a parent at a position, returning it for further tweaks. */
function place(
  parent: Group,
  mesh: Mesh,
  x: number,
  y: number,
  z: number,
): Mesh {
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

/** Per-hero silhouette widths (DESIGN.md §1). */
export function heroWidths(id: HeroId): HeroWidths {
  if (id === "tank") {
    return { shoulder: 0.6, hip: 0.34, chestR: 0.24, waistR: 0.19, hipR: 0.2 };
  }
  if (id === "speedster") {
    return {
      shoulder: 0.42,
      hip: 0.28,
      chestR: 0.17,
      waistR: 0.13,
      hipR: 0.15,
    };
  }
  return { shoulder: 0.46, hip: 0.3, chestR: 0.2, waistR: 0.15, hipR: 0.17 };
}

/**
 * Build the shared articulated hero figure (body, face, costume, joints and
 * secondary-motion parts). Used by both the arena rig and the hero-select
 * showcase so the two figures animate identically.
 */
export function buildHeroFigure(id: HeroId): {
  rig: HeroRig;
  materials: MeshStandardMaterial[];
} {
  const main = heroColor(id);
  const gold = tokenColor(TANK_GOLD.token, TANK_GOLD.fallback);
  const materials: MeshStandardMaterial[] = [];
  const mat = (
    part: string,
    color: string,
    finish: "matte" | "metal" | "glow" | "ice" = "matte",
    gi = 1,
  ) => {
    const material = figureMaterial(`${id}:${part}`, color, finish, gi);
    materials.push(material);
    return material;
  };

  const root = new Group();
  root.name = "hero";
  root.scale.setScalar(FIGURE_SCALE);
  const body = new Group();
  root.add(body);
  // Upper torso pivots at the waist so the spine can bend and counter-rotate.
  const torso = new Group();
  torso.position.set(0, 1.06, 0);
  body.add(torso);

  const suitMat = mat("suit", SUIT_DARK, "matte");
  const accentMat = mat("accent", main, "glow", 0.9);
  const accentMatte = mat("accent-matte", main, "matte");
  const darkMat = mat("dark", SUIT_DARKER, "matte");
  const skinMat = mat("skin", SKIN, "matte");
  const goldMat = mat("gold", gold, "metal");
  const eyeMat = mat("eye", main, "glow", 1.2);

  const w = heroWidths(id);
  const shoulderY = 1.46;
  const hipY = 0.96;
  // Torso-local Y for a world-space landmark (torso group sits at y=1.06).
  const tY = (worldY: number) => worldY - 1.06;

  // --- Torso: tapered chest → waist → hip flare -------------------------
  const chest = new Mesh(cylinderGeo(w.chestR, w.waistR, 0.34, 14), suitMat);
  place(torso, chest, 0, tY(1.27), 0);
  const waist = new Mesh(cylinderGeo(w.waistR, w.hipR, 0.2, 14), suitMat);
  place(body, waist, 0, 1.0, 0);
  const pelvis = new Mesh(sphereGeo(w.hipR, 12, 8), suitMat);
  pelvis.scale.set(1, 0.7, 0.85);
  place(body, pelvis, 0, 0.94, 0);
  // Chest plate / emblem panel (identity accent).
  const chestPlate = new Mesh(boxGeo(w.chestR * 1.5, 0.22, 0.06), accentMatte);
  place(torso, chestPlate, 0, tY(1.3), w.chestR * 0.82);
  // Belt.
  const belt = new Mesh(torusGeo(w.hipR * 0.98, 0.035, 6, 20), darkMat);
  belt.rotation.x = Math.PI / 2;
  place(body, belt, 0, 0.99, 0);
  const buckle = new Mesh(boxGeo(0.09, 0.07, 0.04), accentMat);
  place(body, buckle, 0, 0.99, w.hipR * 0.9);

  // --- Neck + head (head group pivots at the neck base) -----------------
  const neck = new Mesh(cylinderGeo(0.05, 0.06, 0.08, 10), skinMat);
  place(torso, neck, 0, tY(1.52), 0);
  const head = new Group();
  head.position.set(0, tY(1.56), 0);
  torso.add(head);
  const hY = (worldY: number) => worldY - 1.56;
  const skull = new Mesh(sphereGeo(0.11, 18, 14), skinMat);
  skull.scale.set(0.82, 1.05, 0.92);
  place(head, skull, 0, hY(1.66), 0);
  // Jaw / chin block for a defined jawline.
  const jaw = new Mesh(boxGeo(0.14, 0.07, 0.14), skinMat);
  place(head, jaw, 0, hY(1.585), 0.01);
  // Brow ridge.
  const brow = new Mesh(boxGeo(0.16, 0.028, 0.04), darkMat);
  place(head, brow, 0, hY(1.685), 0.088);
  // Eyes: matte sockets + emissive pupils.
  for (const side of [-1, 1]) {
    const socket = new Mesh(sphereGeo(0.028, 8, 6), darkMat);
    socket.scale.set(1, 0.8, 0.5);
    place(head, socket, side * 0.042, hY(1.665), 0.092);
    const eye = new Mesh(sphereGeo(0.018, 8, 6), eyeMat);
    place(head, eye, side * 0.042, hY(1.665), 0.104);
  }
  // Nose wedge.
  const nose = new Mesh(coneGeo(0.022, 0.05, 4), skinMat);
  nose.rotation.x = Math.PI / 2;
  place(head, nose, 0, hY(1.645), 0.108);
  // Mouth slot.
  const mouth = new Mesh(boxGeo(0.06, 0.012, 0.02), darkMat);
  place(head, mouth, 0, hY(1.6), 0.098);

  // --- Shoulder pads ----------------------------------------------------
  for (const side of [-1, 1]) {
    const pad = new Mesh(
      sphereGeo(id === "tank" ? 0.11 : 0.075, 12, 8),
      accentMatte,
    );
    pad.scale.set(1.1, 0.7, 1);
    place(torso, pad, side * (w.shoulder / 2), tY(shoulderY + 0.02), 0);
  }

  // --- Arms: shoulder → elbow → wrist nested groups ---------------------
  const armL = new Group();
  const armR = new Group();
  const elbowL = new Group();
  const elbowR = new Group();
  const wristL = new Group();
  const wristR = new Group();
  const armPairs = [
    [-1, armL, elbowL, wristL],
    [1, armR, elbowR, wristR],
  ] as const;
  for (const [side, shoulder, elbow, wrist] of armPairs) {
    const upper = new Mesh(capsuleGeo(0.045, 0.2, 4, 8), suitMat);
    place(shoulder, upper, 0, -0.15, 0);
    elbow.position.set(0, -0.3, 0);
    shoulder.add(elbow);
    const fore = new Mesh(capsuleGeo(0.04, 0.18, 4, 8), accentMatte);
    place(elbow, fore, 0, -0.13, 0);
    wrist.position.set(0, -0.26, 0);
    elbow.add(wrist);
    const hand = new Mesh(sphereGeo(0.045, 8, 6), darkMat);
    hand.scale.set(1, 1.1, 0.8);
    place(wrist, hand, 0, 0, 0);
    shoulder.position.set(side * (w.shoulder / 2), tY(shoulderY), 0);
    torso.add(shoulder);
  }

  // --- Legs: hip → knee → ankle nested groups ---------------------------
  const legL = new Group();
  const legR = new Group();
  const kneeL = new Group();
  const kneeR = new Group();
  const ankleL = new Group();
  const ankleR = new Group();
  const legPairs = [
    [-1, legL, kneeL, ankleL],
    [1, legR, kneeR, ankleR],
  ] as const;
  for (const [side, hip, knee, ankle] of legPairs) {
    const thigh = new Mesh(capsuleGeo(0.062, 0.32, 4, 8), suitMat);
    place(hip, thigh, 0, -0.22, 0);
    knee.position.set(0, -0.44, 0);
    hip.add(knee);
    const shin = new Mesh(capsuleGeo(0.05, 0.3, 4, 8), accentMatte);
    place(knee, shin, 0, -0.21, 0);
    ankle.position.set(0, -0.4, 0);
    knee.add(ankle);
    const boot = new Mesh(boxGeo(0.1, 0.1, 0.24), darkMat);
    place(ankle, boot, 0, 0, 0.05);
    hip.position.set(side * (w.hip / 2), hipY, 0);
    body.add(hip);
  }

  // --- Per-hero costume detail -----------------------------------------
  let drone: Group | null = null;
  let scarf: Group | null = null;
  let cape: Group | null = null;

  if (id === "speedster") {
    // Slim lime panels on chest + shins, goggles, lightning bolt, scarf.
    const bolt = new Mesh(boxGeo(0.03, 0.12, 0.02), accentMat);
    bolt.rotation.z = 0.4;
    place(torso, bolt, 0, tY(1.3), w.chestR * 0.9);
    for (const side of [-1, 1]) {
      const lens = new Mesh(sphereGeo(0.024, 8, 6), accentMat);
      lens.scale.set(1, 0.7, 0.4);
      place(head, lens, side * 0.042, hY(1.665), 0.11);
      const shinPanel = new Mesh(boxGeo(0.02, 0.16, 0.03), accentMat);
      place(side < 0 ? kneeL : kneeR, shinPanel, 0, -0.2, 0.05);
    }
    // Trailing scarf: a pivot group at the neck so it can lag and flutter.
    scarf = new Group();
    scarf.position.set(0, tY(1.44), -0.08);
    const tail = new Mesh(boxGeo(0.06, 0.34, 0.02), accentMat);
    place(scarf, tail, 0, -0.15, -0.04);
    scarf.rotation.x = 0.5;
    torso.add(scarf);
  } else if (id === "tank") {
    // Broad crimson chest plate with gold trim, gold shield insignia.
    const plate = new Mesh(boxGeo(w.chestR * 1.9, 0.26, 0.08), accentMatte);
    place(torso, plate, 0, tY(1.3), w.chestR * 0.78);
    const trim = new Mesh(boxGeo(w.chestR * 2.0, 0.03, 0.09), goldMat);
    place(torso, trim, 0, tY(1.42), w.chestR * 0.78);
    const shield = new Mesh(boxGeo(0.1, 0.12, 0.03), goldMat);
    place(torso, shield, 0, tY(1.3), w.chestR * 0.86);
    // Oversized gold-rimmed pauldrons.
    for (const side of [-1, 1]) {
      const rim = new Mesh(torusGeo(0.1, 0.02, 6, 16), goldMat);
      rim.rotation.x = Math.PI / 2;
      place(torso, rim, side * (w.shoulder / 2), tY(shoulderY + 0.05), 0);
    }
    // Heavy gauntlets with gold knuckle band.
    for (const elbow of [elbowL, elbowR]) {
      const gaunt = new Mesh(boxGeo(0.1, 0.14, 0.1), accentMatte);
      place(elbow, gaunt, 0, -0.16, 0);
      const band = new Mesh(boxGeo(0.11, 0.03, 0.11), goldMat);
      place(elbow, band, 0, -0.24, 0);
    }
    // Wide gold utility belt.
    const wideBelt = new Mesh(torusGeo(w.hipR * 1.02, 0.05, 6, 20), goldMat);
    wideBelt.rotation.x = Math.PI / 2;
    place(body, wideBelt, 0, 0.99, 0);
  } else if (id === "blaster") {
    // Amber chest emitter, visor band, gauntlet cannons, boot cuffs.
    const emitter = new Mesh(sphereGeo(0.05, 10, 8), accentMat);
    place(torso, emitter, 0, tY(1.3), w.chestR * 0.86);
    const visor = new Mesh(boxGeo(0.16, 0.03, 0.03), accentMat);
    place(head, visor, 0, hY(1.665), 0.1);
    for (const elbow of [elbowL, elbowR]) {
      const cannon = new Mesh(cylinderGeo(0.05, 0.06, 0.16, 10), accentMatte);
      cannon.rotation.x = Math.PI / 2;
      place(elbow, cannon, 0, -0.2, 0.06);
      const muzzle = new Mesh(torusGeo(0.05, 0.014, 6, 14), accentMat);
      place(elbow, muzzle, 0, -0.2, 0.15);
    }
    for (const knee of [kneeL, kneeR]) {
      const cuff = new Mesh(cylinderGeo(0.06, 0.07, 0.06, 10), accentMatte);
      place(knee, cuff, 0, -0.34, 0);
    }
    // Belt pouches.
    for (const side of [-1, 1]) {
      const pouch = new Mesh(boxGeo(0.05, 0.06, 0.04), darkMat);
      place(body, pouch, side * 0.1, 0.98, w.hipR * 0.7);
    }
  } else if (id === "tech") {
    // Cyan circuit lines, visor, chest core, backpack, wrist console, drone.
    const core = new Mesh(sphereGeo(0.045, 10, 8), accentMat);
    place(torso, core, 0, tY(1.3), w.chestR * 0.86);
    const visor = new Mesh(boxGeo(0.16, 0.03, 0.03), accentMat);
    place(head, visor, 0, hY(1.665), 0.1);
    for (const side of [-1, 1]) {
      const line = new Mesh(boxGeo(0.012, 0.2, 0.012), accentMat);
      place(torso, line, side * 0.06, tY(1.2), w.chestR * 0.7);
    }
    const pack = new Mesh(boxGeo(0.16, 0.2, 0.08), darkMat);
    place(torso, pack, 0, tY(1.28), -w.chestR * 0.8);
    const packTrim = new Mesh(boxGeo(0.14, 0.02, 0.09), accentMat);
    place(torso, packTrim, 0, tY(1.36), -w.chestR * 0.8);
    const console = new Mesh(boxGeo(0.05, 0.03, 0.04), accentMat);
    place(elbowR, console, 0, -0.2, 0.05);
    drone = new Group();
    const shell = new Mesh(boxGeo(0.1, 0.1, 0.1), accentMatte);
    drone.add(shell);
    const eye = new Mesh(sphereGeo(0.03, 8, 6), accentMat);
    place(drone, eye, 0, 0, 0.06);
    drone.position.set(0.34, tY(1.5), 0);
    torso.add(drone);
  } else if (id === "frostbite") {
    // Ice-blue crystalline shoulder shards, high collar, chest core, gauntlets.
    const iceMat = mat("ice", ICE_WHITE, "ice");
    const core = new Mesh(sphereGeo(0.045, 10, 8), accentMat);
    place(torso, core, 0, tY(1.3), w.chestR * 0.86);
    const collar = new Mesh(cylinderGeo(0.09, 0.11, 0.1, 12, true), iceMat);
    place(torso, collar, 0, tY(1.5), 0);
    for (const side of [-1, 1]) {
      for (let i = 0; i < 2; i += 1) {
        const shard = new Mesh(coneGeo(0.03, 0.16 + i * 0.06, 5), iceMat);
        shard.rotation.z = -side * (0.3 + i * 0.2);
        place(
          torso,
          shard,
          side * (w.shoulder / 2 + 0.02),
          tY(shoulderY + 0.06),
          -0.02 + i * 0.04,
        );
      }
      const gaunt = new Mesh(coneGeo(0.04, 0.1, 5), iceMat);
      gaunt.rotation.x = Math.PI / 2;
      place(side < 0 ? elbowL : elbowR, gaunt, 0, -0.22, 0.05);
    }
  } else if (id === "shade") {
    // Hooded cloak, layered robe panels, sash, purple trim, faint eyes.
    const hood = new Mesh(coneGeo(0.13, 0.24, 10), darkMat);
    place(head, hood, 0, hY(1.7), -0.02);
    // Cloak hangs from a pivot at the shoulders so it can sway with the body.
    cape = new Group();
    cape.position.set(0, tY(1.5), -w.chestR * 0.9);
    const cloak = new Mesh(boxGeo(w.shoulder * 1.1, 0.9, 0.03), darkMat);
    place(cape, cloak, 0, -0.35, 0);
    cape.rotation.x = 0.12;
    torso.add(cape);
    const robePanel = new Mesh(boxGeo(w.hipR * 1.6, 0.5, 0.04), darkMat);
    place(body, robePanel, 0, 0.78, -w.hipR * 0.6);
    const sash = new Mesh(torusGeo(w.hipR * 0.98, 0.03, 6, 20), accentMatte);
    sash.rotation.x = Math.PI / 2;
    place(body, sash, 0, 0.99, 0);
    const emblem = new Mesh(
      sphereGeo(0.03, 8, 6),
      mat("shade-emblem", SHADE_EDGE, "glow", 1.4),
    );
    place(torso, emblem, 0, tY(1.3), w.chestR * 0.86);
    for (const side of [-1, 1]) {
      const trim = new Mesh(boxGeo(0.02, 0.14, 0.02), accentMatte);
      place(side < 0 ? kneeL : kneeR, trim, 0, -0.2, 0.05);
    }
  }

  return {
    rig: {
      root,
      body,
      torso,
      head,
      armL,
      armR,
      legL,
      legR,
      elbowL,
      elbowR,
      kneeL,
      kneeR,
      ankleL,
      ankleR,
      wristL,
      wristR,
      cape,
      scarf,
      drone,
      widths: w,
    },
    materials,
  };
}

function buildArenaRig(id: HeroId): ArenaRig {
  const { rig, materials } = buildHeroFigure(id);
  const main = heroColor(id);
  const bodyMats = materials.filter((material) => material.userData.shared);
  for (const material of bodyMats) {
    material.userData.baseGlow = material.emissiveIntensity;
  }

  // --- Ground ring, attack flash, ability ring, ultimate aura -----------
  const ringMat = glow(main, 1.3, 0.85);
  const ring = new Mesh(new RingGeometry(0.72, 0.92, 32), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.03;
  rig.root.add(ring);

  const flashMat = glow(main, 2.6, 0.9);
  const flash = new Mesh(new ConeGeometry(0.5, 1.4, 8), flashMat);
  flash.rotation.x = Math.PI / 2;
  flash.position.set(0, 1.1, 0.9);
  flash.visible = false;
  rig.body.add(flash);

  const abilityRingMat = glow(CYAN, 1.8, 0.8);
  const abilityRing = new Mesh(
    new TorusGeometry(1, 0.08, 6, 32),
    abilityRingMat,
  );
  abilityRing.rotation.x = -Math.PI / 2;
  abilityRing.position.y = 0.08;
  abilityRing.visible = false;
  rig.root.add(abilityRing);

  const auraMat = glow(WARNING, 1.6, 0.35);
  const aura = new Mesh(
    new CylinderGeometry(1.1, 1.3, 2.6, 16, 1, true),
    auraMat,
  );
  aura.position.y = 1.3;
  aura.visible = false;
  rig.root.add(aura);

  return {
    rig,
    effects: {
      ring,
      ringMat,
      flash,
      flashMat,
      abilityRing,
      abilityRingMat,
      aura,
      auraMat,
    },
    bodyMats,
    anim: createHeroAnimState(),
  };
}

/**
 * Attach a hero rig to the scene. Returns a detach function that removes the
 * rig, its storm effect and every registered updater and disposes the
 * geometry/materials it created. `detachHero` is the same function, exported
 * under a descriptive name for the mid-run hero-switch path in render.ts.
 */
export function attachHero(
  registry: SceneRegistry,
  heroId: HeroId,
): () => void {
  const arena = buildArenaRig(heroId);
  const { rig, effects } = arena;
  registry.entities.add(rig.root);
  registry.setObject("hero", rig.root);

  const stormMat = glow(ICE_WHITE, 1.2, 0.18);
  const storm = new Mesh(
    new CylinderGeometry(1, 1, 2.4, 32, 1, true),
    stormMat,
  );
  storm.visible = false;
  registry.entities.add(storm);

  const detach = registry.addUpdater(({ world, time, delta }) => {
    syncHero(arena, world.player, time, delta);
    const blizzard = world.player.blizzard;
    storm.visible = !!blizzard;
    if (blizzard) {
      const pos = worldToScene(blizzard.x, blizzard.y);
      const r = world.hero.ultimate.radius * 0.1;
      storm.position.set(pos.x, 1.2, pos.z);
      storm.scale.set(r, 1, r);
      storm.rotation.y = time * 2;
      stormMat.opacity = 0.14 + Math.sin(time * 9) * 0.05;
    }
  });

  return () => {
    detach();
    registry.entities.remove(storm);
    storm.geometry.dispose();
    stormMat.dispose();
    registry.entities.remove(rig.root);
    // Shared geometry/materials live in the materials.ts caches and are reused
    // across rigs, so only the per-rig effect materials are disposed here.
    effects.ringMat.dispose();
    effects.flashMat.dispose();
    effects.abilityRingMat.dispose();
    effects.auraMat.dispose();
  };
}

/**
 * Dispose and remove a previously attached hero rig. Equivalent to calling the
 * detach function returned by `attachHero`; provided as a named export so the
 * mesh-swap path reads clearly.
 */
export function detachHero(detach: () => void): void {
  detach();
}

/* ------------------------------------------------------------------------- *
 * Shared procedural animation
 *
 * `animateHeroRig` is the single source of motion for both the arena figure
 * and the hero-select showcase. It is allocation-free (scalar math only) and
 * writes joint rotations directly, so it can run every frame for every rig.
 * ------------------------------------------------------------------------- */

/** Easing helpers (all map 0→1 to 0→1). */
function easeInOutCubic(x: number): number {
  return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2;
}
function easeOutQuad(x: number): number {
  return 1 - (1 - x) * (1 - x);
}
function easeOutBack(x: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * (x - 1) ** 3 + c1 * (x - 1) ** 2;
}
function easeOutElastic(x: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const c4 = (2 * Math.PI) / 3;
  return 2 ** (-10 * x) * Math.sin((x * 10 - 0.75) * c4) + 1;
}
function clamp01(x: number): number {
  return x < 0 ? 0 : x > 1 ? 1 : x;
}
/** Frame-rate independent exponential smoothing factor. */
function damp(rate: number, delta: number): number {
  return 1 - Math.exp(-rate * Math.max(0, delta));
}

/** Per-rig animation memory (state smoothing + secondary-motion springs). */
export interface HeroAnimState {
  /** Smoothed 0→1 walk weight so idle↔walk never pops. */
  walk: number;
  /** Smoothed 0→1 run weight (fast movement). */
  run: number;
  /** Smoothed dodge weight. */
  dodge: number;
  /** Smoothed hit-reaction weight. */
  hit: number;
  /** Smoothed attack weight (0 when no attack is playing). */
  attack: number;
  /** Last attack kind seen, so a new attack can reset its blend. */
  lastKind: string | null;
  /** Seconds since the current attack started (for anticipation timing). */
  attackAge: number;
  /** Damped cape/scarf swing angle (radians). */
  cloth: number;
  clothVel: number;
  /** Damped drone bob offset. */
  drone: number;
  droneVel: number;
  /** Previous body y (for cloth inertia). */
  prevBodyY: number;
}

export function createHeroAnimState(): HeroAnimState {
  return {
    walk: 0,
    run: 0,
    dodge: 0,
    hit: 0,
    attack: 0,
    lastKind: null,
    attackAge: 0,
    cloth: 0,
    clothVel: 0,
    drone: 0,
    droneVel: 0,
    prevBodyY: 0,
  };
}

/** Inputs the animation needs; the arena fills these from the Player. */
export interface HeroAnimInput {
  time: number;
  delta: number;
  moving: boolean;
  /** 0→1 movement intensity (1 = full speed). */
  speed: number;
  attack: AttackAnim | null;
  dodging: boolean;
  /** 0→1 hit-reaction strength (decays to 0). */
  hit: number;
}

/**
 * Drive every joint of a hero rig for one frame. Pure scalar math — no
 * allocations — so it is safe to call for the arena rig and the showcase rig.
 */
export function animateHeroRig(
  rig: HeroRig,
  state: HeroAnimState,
  input: HeroAnimInput,
): void {
  const { time, delta } = input;
  const dt = Math.max(0, Math.min(0.05, delta));

  // --- State weights (smoothed so transitions never pop) ----------------
  const runTarget = input.moving ? clamp01((input.speed - 0.55) / 0.45) : 0;
  const walkTarget = input.moving ? 1 : 0;
  state.walk += (walkTarget - state.walk) * damp(14, dt);
  state.run += (runTarget - state.run) * damp(10, dt);
  state.dodge += ((input.dodging ? 1 : 0) - state.dodge) * damp(18, dt);
  state.hit += (clamp01(input.hit) - state.hit) * damp(22, dt);

  const anim = input.attack;
  if (anim) {
    if (state.lastKind !== anim.kind) {
      state.lastKind = anim.kind;
      state.attackAge = 0;
    }
    state.attackAge += dt;
    state.attack += (1 - state.attack) * damp(26, dt);
  } else {
    state.attack += (0 - state.attack) * damp(16, dt);
    if (state.attack < 0.01) state.lastKind = null;
  }

  const walk = state.walk;
  const run = state.run;
  const dodge = state.dodge;
  const hit = state.hit;
  const attackW = state.attack;
  const stride = Math.sin(time * 12);
  const stride2 = Math.sin(time * 24);
  const gait = walk * (1 - run * 0.35);

  // --- Idle: breathing, weight shift, relaxed arms ----------------------
  const breath = Math.sin(time * 1.6);
  const sway = Math.sin(time * 0.8);
  const idle = 1 - walk;

  // --- Locomotion: multi-joint articulated gait -------------------------
  const hipAmp = (0.32 + run * 0.22) * gait;
  const kneeAmp = (0.55 + run * 0.5) * gait;
  const armAmp = (0.38 + run * 0.45) * gait;
  const bobAmp = (0.035 + run * 0.05) * gait;

  // Hip swing (thigh) — opposite legs out of phase.
  let legLX = -stride * hipAmp;
  let legRX = stride * hipAmp;
  // Knee bend lags the thigh by ~90° so the back-swing folds naturally.
  const kneeLag = Math.sin(time * 12 - Math.PI / 2);
  let kneeLX = Math.max(0, kneeLag) * kneeAmp + 0.04;
  let kneeRX = Math.max(0, -kneeLag) * kneeAmp + 0.04;
  // Ankle counter-rotation keeps the planted foot flat.
  let ankleLX = -legLX * 0.5 - kneeLX * 0.4;
  let ankleRX = -legRX * 0.5 - kneeRX * 0.4;

  // Arm swing opposite the legs, with elbow follow-through.
  let armLX = stride * armAmp;
  let armRX = -stride * armAmp;
  let elbowLX = -0.16 - Math.max(0, stride) * (0.35 + run * 0.4);
  let elbowRX = -0.16 - Math.max(0, -stride) * (0.35 + run * 0.4);
  let wristLX = -Math.max(0, stride) * 0.25;
  let wristRX = -Math.max(0, -stride) * 0.25;

  // Torso counter-rotation + forward lean when running.
  let torsoY = -stride * 0.09 * gait;
  let torsoX = run * 0.16 + walk * 0.04;
  let bodyY = Math.abs(stride2) * bobAmp;
  let bodyZ = stride * 0.03 * gait;
  let headX = -torsoX * 0.5;
  let headY = stride * 0.05 * gait;

  // Idle overlay: breathing bob, hip sway, relaxed bent arms, head micro-turn.
  bodyY += breath * 0.008 * idle;
  bodyZ += sway * 0.01 * idle;
  torsoX += breath * 0.012 * idle;
  headY += Math.sin(time * 0.6) * 0.06 * idle;
  headX += Math.sin(time * 0.9) * 0.02 * idle;
  armLX += -0.05 * idle;
  armRX += -0.05 * idle;
  elbowLX += -0.08 * idle;
  elbowRX += -0.08 * idle;

  // --- Attack: anticipation → strike → follow-through -------------------
  if (anim && attackW > 0.001) {
    const dur = Math.max(0.0001, anim.dur);
    const p = clamp01(1 - anim.t / dur);
    const kind = anim.kind;
    // Master envelope, remapped with easing per phase.
    const windup = easeInOutCubic(clamp01(p / 0.25));
    const strike = easeOutQuad(clamp01((p - 0.25) / 0.4));
    const recover = easeInOutCubic(clamp01((p - 0.65) / 0.35));
    // -1 (cocked back) → +1 (extended) → settle.
    const swing = -windup + strike * 2 - recover * 1.0;
    const overshoot = easeOutBack(clamp01((p - 0.55) / 0.45));

    if (kind === "basic") {
      // Right-arm jab: shoulder → elbow → wrist whip.
      const jab = swing * attackW;
      armRX += -jab * 1.5;
      elbowRX += -0.2 - Math.max(0, jab) * 0.9 + Math.max(0, -jab) * 0.5;
      wristRX += -Math.max(0, jab) * 0.5;
      // Left arm braces back for counterbalance.
      armLX += jab * 0.35;
      // Torso twists into the punch, hips lead.
      torsoY += -jab * 0.28;
      bodyZ += -jab * 0.04;
      headY += -jab * 0.12;
      // Slight forward step-in on the strike.
      legRX += Math.max(0, jab) * 0.18;
      kneeRX += Math.max(0, jab) * 0.2;
    } else if (kind === "ability1" || kind === "ability2") {
      // Two-handed, body-driven cast: crouch, then push both arms forward.
      const cast = swing * attackW;
      const crouch = windup * (1 - strike) * attackW;
      armLX += -cast * 1.1;
      armRX += -cast * 1.1;
      elbowLX += -0.3 - Math.max(0, cast) * 0.5;
      elbowRX += -0.3 - Math.max(0, cast) * 0.5;
      wristLX += -Math.max(0, cast) * 0.3;
      wristRX += -Math.max(0, cast) * 0.3;
      torsoY += cast * 0.22;
      torsoX += -crouch * 0.18 + Math.max(0, cast) * 0.12;
      bodyY += -crouch * 0.06;
      kneeLX += crouch * 0.35;
      kneeRX += crouch * 0.35;
      legLX += crouch * 0.2;
      legRX += crouch * 0.2;
      headX += -Math.max(0, cast) * 0.1;
    } else if (kind === "ultimate") {
      // Big anticipation crouch → explosive extension → long settle.
      const crouch = windup * (1 - strike) * attackW;
      const burst = Math.max(0, swing) * attackW;
      const settle = overshoot * attackW;
      bodyY += -crouch * 0.14 + burst * 0.22 - settle * 0.04;
      torsoX += -crouch * 0.3 + burst * 0.2;
      kneeLX += crouch * 0.7;
      kneeRX += crouch * 0.7;
      legLX += crouch * 0.35;
      legRX += crouch * 0.35;
      armLX += -crouch * 0.6 - burst * 1.6;
      armRX += -crouch * 0.6 - burst * 1.6;
      elbowLX += -0.2 - burst * 0.4;
      elbowRX += -0.2 - burst * 0.4;
      torsoY += burst * 0.1;
      headX += -burst * 0.25;
    } else {
      // Enemy-style kinds (contact/shot/summon/slam) — a small recoil.
      torsoX += -swing * 0.12 * attackW;
    }
  }

  // --- Dodge: lean + squash-stretch -------------------------------------
  if (dodge > 0.001) {
    const squash = Math.sin(clamp01(dodge) * Math.PI);
    torsoX += -0.5 * dodge;
    bodyY += 0.1 * dodge;
    rig.body.scale.set(1 + squash * 0.04, 1 - squash * 0.08, 1 + squash * 0.04);
    armLX += -0.5 * dodge;
    armRX += -0.5 * dodge;
    kneeLX += 0.4 * dodge;
    kneeRX += 0.4 * dodge;
  } else {
    rig.body.scale.set(1, 1, 1);
  }

  // --- Hit reaction: torso recoil + head snap, elastic decay ------------
  if (hit > 0.001) {
    const recoil = easeOutElastic(clamp01(hit)) * hit;
    torsoX += -recoil * 0.22;
    headX += -recoil * 0.3;
    torsoY += recoil * 0.08;
    armLX += recoil * 0.3;
    armRX += recoil * 0.3;
  }

  // --- Write joints -----------------------------------------------------
  rig.body.position.y = bodyY;
  rig.body.rotation.z = bodyZ;
  rig.torso.rotation.x = torsoX;
  rig.torso.rotation.y = torsoY;
  rig.head.rotation.x = headX;
  rig.head.rotation.y = headY;

  rig.legL.rotation.x = legLX;
  rig.legR.rotation.x = legRX;
  rig.kneeL.rotation.x = kneeLX;
  rig.kneeR.rotation.x = kneeRX;
  rig.ankleL.rotation.x = ankleLX;
  rig.ankleR.rotation.x = ankleRX;

  rig.armL.rotation.x = armLX;
  rig.armR.rotation.x = armRX;
  rig.elbowL.rotation.x = elbowLX;
  rig.elbowR.rotation.x = elbowRX;
  rig.wristL.rotation.x = wristLX;
  rig.wristR.rotation.x = wristRX;

  // --- Secondary motion: damped cloth + drone follow --------------------
  // Cloth lags the body's vertical motion and the torso lean (spring).
  const bodyVel = (bodyY - state.prevBodyY) / Math.max(dt, 1 / 240);
  state.prevBodyY = bodyY;
  const clothTarget =
    Math.sin(time * 1.2) * 0.06 +
    Math.sin(time * 3.1) * 0.02 +
    -bodyVel * 0.35 +
    torsoX * 0.6 +
    walk * 0.12 +
    run * 0.2;
  const clothAccel = (clothTarget - state.cloth) * 60 - state.clothVel * 9;
  state.clothVel += clothAccel * dt;
  state.cloth += state.clothVel * dt;
  if (rig.cape) {
    rig.cape.rotation.x = 0.12 + state.cloth;
    rig.cape.rotation.z = Math.sin(time * 1.4) * 0.04 + torsoY * 0.5;
  }
  if (rig.scarf) {
    rig.scarf.rotation.x = 0.5 + state.cloth * 1.4;
    rig.scarf.rotation.z = Math.sin(time * 2.2) * 0.12 + torsoY * 0.8;
  }
  if (rig.drone) {
    const droneTarget = Math.sin(time * 3) * 0.08 + Math.sin(time * 1.1) * 0.03;
    const droneAccel = (droneTarget - state.drone) * 40 - state.droneVel * 7;
    state.droneVel += droneAccel * dt;
    state.drone += state.droneVel * dt;
    rig.drone.position.y = 1.5 - 1.06 + state.drone;
    rig.drone.rotation.y = time * 2;
    rig.drone.rotation.z = Math.sin(time * 2.4) * 0.08;
  }
}

function syncHero(
  arena: ArenaRig,
  player: Player,
  time: number,
  delta: number,
): void {
  const { rig, effects } = arena;
  const pos = worldToScene(player.x, player.y);
  // Altitude is authored in world units, so it scales with the same
  // worldToScene mapping as the ground position.
  rig.root.position.set(pos.x, worldToSceneLength(player.z), pos.z);
  rig.root.rotation.y = Math.atan2(player.facing.x, player.facing.y);

  // Movement intensity: the player has no speed field, so derive a 0→1
  // weight from whether it is moving (full speed) — the run weight then
  // ramps in over the first frames of sustained movement.
  const speed = player.moving ? 1 : 0;
  const hitStrength =
    player.hitFlash > 0 ? Math.min(1, player.hitFlash / 0.3) : 0;

  animateHeroRig(rig, arena.anim, {
    time,
    delta,
    moving: player.moving,
    speed,
    attack: player.attackAnim,
    dodging: player.dodgeTimer > 0,
    hit: hitStrength,
  });

  applyAttackEffects(arena, player.attackAnim, time);

  const dodging = player.dodgeTimer > 0;
  const invuln = player.invuln > 0 && Math.floor(time * 20) % 2 === 0;
  const hidden = player.invisible > 0;
  for (const material of arena.bodyMats) {
    material.emissiveIntensity = dodging
      ? 2.6
      : invuln
        ? 2.2
        : material.userData.baseGlow;
    material.transparent = hidden;
    material.opacity = hidden ? 0.22 : 1;
  }

  effects.ring.scale.setScalar(1 + Math.sin(time * 3) * 0.05);
  effects.ringMat.opacity = player.ultimateActive > 0 ? 1 : 0.85;

  const ultimate = player.ultimateActive > 0;
  effects.aura.visible = ultimate;
  if (ultimate) {
    effects.aura.rotation.y = time * 3;
    effects.auraMat.opacity = 0.25 + Math.sin(time * 10) * 0.1;
  }
}

function applyAttackEffects(
  arena: ArenaRig,
  anim: AttackAnim | null,
  time: number,
): void {
  const { effects } = arena;
  effects.flash.visible = false;
  effects.abilityRing.visible = false;
  if (!anim) return;
  const progress = 1 - anim.t / anim.dur;
  const punch = Math.sin(progress * Math.PI);

  if (anim.kind === "basic") {
    effects.flash.visible = true;
    effects.flash.scale.setScalar(0.6 + punch * 0.9);
    effects.flash.position.z = 0.9 + punch * 0.5;
    effects.flashMat.opacity = 0.9 * (1 - progress);
  } else if (anim.kind === "ability1" || anim.kind === "ability2") {
    effects.abilityRing.visible = true;
    effects.abilityRing.scale.setScalar(0.6 + progress * 3.2);
    effects.abilityRingMat.opacity = 0.85 * (1 - progress);
    effects.abilityRingMat.color.copy(
      cssColor(anim.kind === "ability1" ? CYAN : MAGENTA),
    );
    effects.abilityRingMat.emissive.copy(
      cssColor(anim.kind === "ability1" ? CYAN : MAGENTA),
    );
  } else if (anim.kind === "ultimate") {
    effects.abilityRing.visible = true;
    effects.abilityRing.scale.setScalar(1 + progress * 6);
    effects.abilityRingMat.opacity = 0.9 * (1 - progress);
    effects.abilityRingMat.color.copy(cssColor(WARNING));
    effects.abilityRingMat.emissive.copy(cssColor(WARNING));
  } else {
    // Enemy-style kinds: a tiny idle twitch, kept for parity.
    void time;
  }
}
