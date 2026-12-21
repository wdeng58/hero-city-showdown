import { FIGURE_SCALE, worldToScene } from "@/game/city";
import {
  SUCCESS,
  WARNING,
  cssColor,
  matte,
  tokenColor,
} from "@/game/three/materials";
import {
  createQuestMarker,
  isMarkerMesh,
  isQuestActive,
  syncQuestMarker,
} from "@/game/three/questMarkers";
import type { SceneRegistry } from "@/game/three/registry";
import type { Civilian } from "@/game/types";
import {
  BoxGeometry,
  CapsuleGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  RingGeometry,
  SphereGeometry,
} from "three";

/**
 * Civilians: small neutral figures that wander the sidewalks. When the hero
 * reaches one the engine marks it rescued; the figure then fades out and a
 * green rescue ring pops in its place.
 *
 * Each rig is modeled with a jacket torso, a head with hair, arms, legs,
 * shoes and a shoulder bag so the figure reads as a person at FIGURE_SCALE.
 *
 * Rescue-quest civilians spawn trapped inside a barred cage. The cage is built
 * once per pooled rig and toggled by visibility; as `cageHp` drops the bars
 * bend, tint toward warning red and shed a bar per hit, so 3 → 2 → 1 → broken
 * each read differently. On break the cage hides and the freed figure renders
 * normally with its rescue ring / quest marker.
 */

interface CivilianRig {
  root: Group;
  bodyMat: MeshStandardMaterial;
  ring: Mesh;
  ringMat: MeshStandardMaterial;
  marker: Group;
  cage: Group;
  cageMat: MeshStandardMaterial;
  cageBars: Mesh[];
  cageTop: Group;
}

const CAGE_BAR_COUNT = 8;
const CAGE_RADIUS = 0.62;
const CAGE_HEIGHT = 1.55;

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

function buildCage(): {
  cage: Group;
  cageMat: MeshStandardMaterial;
  cageBars: Mesh[];
  cageTop: Group;
} {
  const cage = new Group();
  cage.name = "cage";
  const cageMat = matte("oklch(0.42 0.03 250)", 0.5);
  cageMat.metalness = 0.55;
  cageMat.emissive = cssColor(WARNING);
  cageMat.emissiveIntensity = 0;

  const barGeo = new CylinderGeometry(0.035, 0.035, CAGE_HEIGHT, 6);
  const cageBars: Mesh[] = [];
  for (let i = 0; i < CAGE_BAR_COUNT; i += 1) {
    const a = (i / CAGE_BAR_COUNT) * Math.PI * 2;
    const bar = new Mesh(barGeo, cageMat);
    bar.position.set(
      Math.cos(a) * CAGE_RADIUS,
      CAGE_HEIGHT / 2,
      Math.sin(a) * CAGE_RADIUS,
    );
    bar.userData.baseX = bar.position.x;
    bar.userData.baseZ = bar.position.z;
    bar.userData.angle = a;
    cage.add(bar);
    cageBars.push(bar);
  }

  // Top frame: a ring of short beams plus a cap plate.
  const top = new Group();
  top.position.y = CAGE_HEIGHT;
  const beamGeo = new BoxGeometry(
    0.06,
    0.06,
    CAGE_RADIUS * 2 * Math.sin(Math.PI / CAGE_BAR_COUNT) * 1.15,
  );
  for (let i = 0; i < CAGE_BAR_COUNT; i += 1) {
    const a = (i / CAGE_BAR_COUNT) * Math.PI * 2;
    const beam = new Mesh(beamGeo, cageMat);
    beam.position.set(Math.cos(a) * CAGE_RADIUS, 0, Math.sin(a) * CAGE_RADIUS);
    beam.rotation.y = -a + Math.PI / 2;
    top.add(beam);
  }
  const cap = new Mesh(
    new CylinderGeometry(CAGE_RADIUS, CAGE_RADIUS, 0.05, 12),
    cageMat,
  );
  top.add(cap);
  cage.add(top);

  // Base plate.
  const base = new Mesh(
    new CylinderGeometry(CAGE_RADIUS + 0.04, CAGE_RADIUS + 0.04, 0.06, 12),
    cageMat,
  );
  base.position.y = 0.03;
  cage.add(base);

  return { cage, cageMat, cageBars, cageTop: top };
}

function buildRig(): CivilianRig {
  const root = new Group();
  root.scale.setScalar(FIGURE_SCALE);
  const bodyMat = matte("oklch(0.62 0.03 265)", 0.85);
  const skinMat = matte("oklch(0.72 0.04 60)");
  const hairMat = matte("oklch(0.28 0.03 60)", 0.8);
  const shoeMat = matte("oklch(0.2 0.02 268)", 0.7);
  const bagMat = matte("oklch(0.5 0.08 40)", 0.8);

  // Jacket torso (slightly tapered) + collar.
  const body = new Mesh(new CapsuleGeometry(0.24, 0.5, 6, 12), bodyMat);
  place(root, body, 0, 0.62, 0);
  const collar = new Mesh(new CylinderGeometry(0.16, 0.2, 0.1, 12), bodyMat);
  place(root, collar, 0, 0.9, 0);

  // Head with hair cap.
  const head = new Mesh(new SphereGeometry(0.2, 14, 12), skinMat);
  place(root, head, 0, 1.12, 0);
  const hair = new Mesh(new SphereGeometry(0.21, 14, 10), hairMat);
  hair.scale.set(1, 0.7, 1);
  place(root, hair, 0, 1.18, -0.02);

  // Arms.
  for (const side of [-1, 1]) {
    const arm = new Mesh(new CapsuleGeometry(0.07, 0.34, 4, 8), bodyMat);
    arm.position.set(side * 0.26, 0.66, 0);
    arm.rotation.z = side * 0.12;
    root.add(arm);
    const hand = new Mesh(new SphereGeometry(0.06, 8, 6), skinMat);
    place(root, hand, side * 0.3, 0.44, 0);
  }

  // Legs + shoes.
  for (const side of [-1, 1]) {
    const leg = new Mesh(new CapsuleGeometry(0.08, 0.28, 4, 8), bodyMat);
    place(root, leg, side * 0.1, 0.28, 0);
    const shoe = new Mesh(new BoxGeometry(0.12, 0.08, 0.2), shoeMat);
    place(root, shoe, side * 0.1, 0.06, 0.04);
  }

  // Shoulder bag.
  const bag = new Mesh(new BoxGeometry(0.18, 0.2, 0.1), bagMat);
  place(root, bag, 0.26, 0.6, -0.06);
  const strap = new Mesh(new BoxGeometry(0.04, 0.5, 0.04), bagMat);
  strap.rotation.z = 0.5;
  place(root, strap, 0.16, 0.78, -0.02);

  const ringMat = new MeshStandardMaterial({
    color: cssColor(SUCCESS),
    emissive: cssColor(SUCCESS),
    emissiveIntensity: 1.4,
    transparent: true,
    opacity: 0,
    side: 2,
  });
  const ring = new Mesh(new RingGeometry(0.5, 0.72, 24), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.04;
  root.add(ring);
  const marker = createQuestMarker(1.7);
  root.add(marker);

  const cageParts = buildCage();
  cageParts.cage.visible = false;
  root.add(cageParts.cage);

  return {
    root,
    bodyMat,
    ring,
    ringMat,
    marker,
    cage: cageParts.cage,
    cageMat: cageParts.cageMat,
    cageBars: cageParts.cageBars,
    cageTop: cageParts.cageTop,
  };
}

export function attachCivilians(registry: SceneRegistry): () => void {
  const pool: CivilianRig[] = [];
  const active = new Map<number, CivilianRig>();

  const acquire = (): CivilianRig => {
    const rig = pool.pop() ?? buildRig();
    rig.root.visible = true;
    registry.entities.add(rig.root);
    return rig;
  };

  const seen = new Set<number>();
  const detach = registry.addUpdater(({ world, time }) => {
    seen.clear();
    const rescueQuest = isQuestActive(world, "civilians");
    for (const civ of world.civilians) {
      seen.add(civ.id);
      let rig = active.get(civ.id);
      if (!rig) {
        rig = acquire();
        active.set(civ.id, rig);
      }
      syncCivilian(rig, civ, time);
      syncQuestMarker(rig.marker, !civ.rescued && rescueQuest, time, civ.id);
    }
    for (const [id, rig] of active) {
      if (seen.has(id)) continue;
      registry.entities.remove(rig.root);
      rig.root.visible = false;
      pool.push(rig);
      active.delete(id);
    }
  });

  return () => {
    detach();
    for (const rig of [...active.values(), ...pool]) {
      rig.root.traverse((object) => {
        const mesh = object as Mesh;
        if (mesh.geometry && !isMarkerMesh(mesh)) mesh.geometry.dispose();
      });
      rig.bodyMat.dispose();
      rig.ringMat.dispose();
      rig.cageMat.dispose();
    }
    active.clear();
    pool.length = 0;
  };
}

/**
 * Drive the cage damage look. `cageHp` 3 → 2 → 1 → broken:
 * - 3 (intact): clean bars, no glow.
 * - 2: bars tint toward warning red, one bar bends outward.
 * - 1: strong red emissive, three bars bent, top frame sags.
 * - 0 / broken: cage hidden entirely.
 */
function syncCage(rig: CivilianRig, civ: Civilian, time: number): void {
  const maxHp = civ.cageMaxHp ?? 3;
  const hp = civ.cageHp ?? maxHp;
  const broken = civ.cageBroken === true || civ.rescued || hp <= 0;
  if (broken) {
    if (rig.cage.visible) rig.cage.visible = false;
    return;
  }
  if (!rig.cage.visible) rig.cage.visible = true;

  const damage = Math.max(0, Math.min(1, 1 - hp / Math.max(1, maxHp)));
  // Emissive warning glow grows with damage.
  rig.cageMat.emissiveIntensity = damage * 1.8;
  // Bars bend outward progressively; the most damaged ones bend furthest.
  const bentCount = Math.round(damage * rig.cageBars.length);
  for (let i = 0; i < rig.cageBars.length; i += 1) {
    const bar = rig.cageBars[i];
    const baseX = bar.userData.baseX as number;
    const baseZ = bar.userData.baseZ as number;
    const angle = bar.userData.angle as number;
    const bent = i < bentCount;
    const bend = bent ? 0.16 + damage * 0.18 : 0;
    const wobble = bent ? Math.sin(time * 6 + i) * 0.02 : 0;
    bar.position.x = baseX + Math.cos(angle) * (bend + wobble);
    bar.position.z = baseZ + Math.sin(angle) * (bend + wobble);
    bar.rotation.z = bent ? Math.cos(angle) * 0.22 : 0;
    bar.rotation.x = bent ? -Math.sin(angle) * 0.22 : 0;
  }
  // Top frame sags as the cage weakens.
  rig.cageTop.position.y = CAGE_HEIGHT - damage * 0.12;
  rig.cageTop.rotation.z = damage * 0.06;
}

function syncCivilian(rig: CivilianRig, civ: Civilian, time: number): void {
  const pos = worldToScene(civ.x, civ.y);
  rig.root.position.set(pos.x, 0, pos.z);
  syncCage(rig, civ, time);
  if (civ.rescued) {
    rig.root.scale.setScalar(FIGURE_SCALE * 0.6);
    rig.ringMat.opacity = 0.9;
    rig.ring.scale.setScalar(1 + Math.sin(time * 4) * 0.12);
    return;
  }
  rig.root.scale.setScalar(FIGURE_SCALE);
  rig.ringMat.opacity = 0;
  // Caged civilians stay put; freed ones wander with a bob.
  const caged = civ.cageBroken === false || (civ.cageHp ?? 0) > 0;
  if (caged) {
    rig.root.rotation.y = Math.sin(time * 0.6 + civ.id) * 0.15;
    rig.root.position.y = 0;
  } else {
    rig.root.rotation.y = Math.sin(time * 0.8 + civ.id) * 0.6;
    rig.root.position.y = Math.abs(Math.sin(time * 3 + civ.id)) * 0.05;
  }
}

export const CIVILIAN_TINT = tokenColor("--success", SUCCESS);
