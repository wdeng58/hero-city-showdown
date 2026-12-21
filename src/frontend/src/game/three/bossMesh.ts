import { FIGURE_SCALE, worldToScene } from "@/game/city";
import {
  ARMOR,
  ARMOR_DARK,
  CYAN,
  DESTRUCTIVE,
  WARNING,
  boxGeo,
  coneGeo,
  cssColor,
  cylinderGeo,
  figureMaterial,
  glow,
  sphereGeo,
  torusGeo,
} from "@/game/three/materials";
const ROBE_WHITE = "oklch(0.96 0.012 265)";
const ROBE_TRIM = "oklch(0.82 0.16 85)";
const MASK_METAL = "oklch(0.82 0.03 265)";

import type { SceneRegistry } from "@/game/three/registry";
import type { Boss } from "@/game/types";
import {
  Group,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  SphereGeometry,
  TorusGeometry,
} from "three";

/**
 * Dr. Dread: a 3u-tall comic-book villain — long white robe with layered cloth
 * folds, a faceted gunmetal mask with a jaw grille and glowing red eyes, a red
 * emissive chest reactor, a dark cape, armored gauntlets and a belt. Phase 2
 * raises a cyan force-field bubble; phase 3 turns his core and eyes white-hot
 * and adds a faceted crown of spikes with red emissive tips.
 *
 * The arms hang from shoulder pivot groups and the head from a neck pivot so
 * attacks read as articulated body motion (anticipation → strike →
 * follow-through) with eased curves, and the cape sways as damped secondary
 * motion. Geometry and materials come from the shared caches in `materials.ts`;
 * only the per-rig effect materials (core, eyes, shield, cape) are owned and
 * disposed on detach.
 */

interface BossRig {
  root: Group;
  body: Group;
  /** Upper-torso group for spine bend. */
  torso: Group;
  /** Head pivot group. */
  head: Group;
  armL: Group;
  armR: Group;
  /** Cape pivot group (secondary sway). */
  capePivot: Group;
  coreMat: MeshStandardMaterial;
  eyeMat: MeshStandardMaterial;
  shield: Mesh;
  shieldMat: MeshStandardMaterial;
  shieldRing: Mesh;
  shieldRingMat: MeshStandardMaterial;
  spikes: Group;
  cape: Mesh;
  capeMat: MeshStandardMaterial;
  /** Damped cape swing angle + velocity. */
  capeAngle: number;
  capeVel: number;
  /** Smoothed attack weight so poses blend in/out. */
  attackW: number;
  lastKind: string | null;
}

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
function clamp01(x: number): number {
  return x < 0 ? 0 : x > 1 ? 1 : x;
}
function damp(rate: number, delta: number): number {
  return 1 - Math.exp(-rate * Math.max(0, delta));
}

function buildRig(): BossRig {
  const root = new Group();
  root.scale.setScalar(FIGURE_SCALE);
  const body = new Group();
  root.add(body);
  // Upper torso pivots at the waist for spine bend.
  const torso = new Group();
  torso.position.y = 1.9;
  body.add(torso);

  const robeMat = figureMaterial("dread:robe", ROBE_WHITE, "matte");
  const trimMat = figureMaterial("dread:trim", ROBE_TRIM, "metal");
  const metalMat = figureMaterial("dread:metal", MASK_METAL, "metal");
  const darkMat = figureMaterial("dread:dark", ARMOR_DARK, "matte");
  const armorMat = figureMaterial("dread:armor", ARMOR, "metal");

  // Long white robe: flared cone from shoulders to the ground.
  const robe = new Mesh(cylinderGeo(0.85, 1.45, 2.7, 18, true), robeMat);
  robe.position.y = 1.35;
  body.add(robe);
  const robeTop = new Mesh(sphereGeo(0.9, 16, 8), robeMat);
  robeTop.scale.set(1.2, 0.5, 0.85);
  robeTop.position.y = 2.7;
  body.add(robeTop);
  // Layered cloth folds at the hem (overlapping cone segments).
  for (let i = 0; i < 3; i += 1) {
    const fold = new Mesh(
      cylinderGeo(1.2 + i * 0.08, 1.42 + i * 0.06, 0.5, 18, true),
      robeMat,
    );
    fold.position.y = 0.3 + i * 0.28;
    body.add(fold);
  }
  const hem = new Mesh(torusGeo(1.42, 0.06, 6, 28), trimMat);
  hem.rotation.x = Math.PI / 2;
  hem.position.y = 0.05;
  body.add(hem);
  const sash = new Mesh(cylinderGeo(1.02, 1.02, 0.16, 18), trimMat);
  sash.position.y = 1.75;
  body.add(sash);
  // High collar.
  const collar = new Mesh(cylinderGeo(0.5, 0.62, 0.4, 14, true), robeMat);
  collar.position.y = 2.85;
  body.add(collar);

  // Red emissive chest reactor.
  const coreMat = glow(DESTRUCTIVE, 1.8);
  const core = new Mesh(sphereGeo(0.3, 12, 10), coreMat);
  core.position.set(0, 2.25, 0.82);
  body.add(core);
  const coreRing = new Mesh(torusGeo(0.34, 0.05, 6, 20), metalMat);
  coreRing.position.set(0, 2.25, 0.82);
  body.add(coreRing);

  // Faceted metal mask head — pivots at the neck base (y 2.9).
  const head = new Group();
  head.position.y = 2.9;
  body.add(head);
  const hY = (worldY: number) => worldY - 2.9;
  const skull = new Mesh(sphereGeo(0.46, 14, 12), darkMat);
  skull.position.y = hY(3.15);
  head.add(skull);
  const mask = new Mesh(
    new SphereGeometry(
      0.5,
      16,
      12,
      Math.PI / 2 - Math.PI / 2.6,
      Math.PI / 1.3,
      0.25,
      2.3,
    ),
    metalMat,
  );
  mask.position.y = hY(3.15);
  head.add(mask);
  const brow = new Mesh(boxGeo(0.78, 0.09, 0.12), darkMat);
  brow.position.set(0, hY(3.31), 0.5);
  head.add(brow);
  const eyeMat = glow(DESTRUCTIVE, 2.4);
  for (const side of [-1, 1]) {
    const eye = new Mesh(boxGeo(0.22, 0.08, 0.06), eyeMat);
    eye.position.set(side * 0.18, hY(3.2), 0.5);
    head.add(eye);
  }
  // Jaw grille: thin dark boxes.
  for (let i = 0; i < 3; i += 1) {
    const grille = new Mesh(boxGeo(0.34, 0.03, 0.06), darkMat);
    grille.position.set(0, hY(2.98 - i * 0.06), 0.46);
    head.add(grille);
  }
  for (const side of [-1, 1]) {
    const horn = new Mesh(coneGeo(0.16, 0.7, 4), armorMat);
    horn.position.set(side * 0.42, hY(3.7), 0);
    horn.rotation.z = side * 0.35;
    head.add(horn);
  }

  // Arms: robe sleeves + armored gauntlets, hung from shoulder pivots.
  const armL = new Group();
  const armR = new Group();
  for (const [side, arm] of [
    [-1, armL],
    [1, armR],
  ] as const) {
    arm.position.set(side * 1.25, 2.55, 0);
    body.add(arm);
    const sleeve = new Mesh(cylinderGeo(0.26, 0.3, 1.1, 10), robeMat);
    sleeve.position.y = -0.45;
    sleeve.rotation.z = side * 0.12;
    arm.add(sleeve);
    const gaunt = new Mesh(boxGeo(0.5, 0.5, 0.5), armorMat);
    gaunt.position.set(side * 0.1, -1.2, 0);
    arm.add(gaunt);
    const knuckle = new Mesh(boxGeo(0.52, 0.08, 0.52), metalMat);
    knuckle.position.set(side * 0.1, -1.43, 0);
    arm.add(knuckle);
  }
  // Belt.
  const belt = new Mesh(torusGeo(1.0, 0.08, 6, 24), trimMat);
  belt.rotation.x = Math.PI / 2;
  belt.position.y = 1.72;
  body.add(belt);

  // Dark cape hung from a shoulder pivot so it can sway as secondary motion.
  const capeMat = new MeshStandardMaterial({
    color: cssColor(ARMOR_DARK),
    emissive: cssColor(ARMOR_DARK),
    emissiveIntensity: 0.12,
    roughness: 0.8,
    side: 2,
  });
  const capePivot = new Group();
  capePivot.position.set(0, 3.1, -0.95);
  body.add(capePivot);
  const cape = new Mesh(new PlaneGeometry(2.2, 3.1), capeMat);
  cape.position.set(0, -1.5, 0);
  capePivot.add(cape);
  capePivot.rotation.x = 0.12;

  // Phase-3 spikes: faceted metal with red emissive tips.
  const spikes = new Group();
  const spikeTipMat = glow(DESTRUCTIVE, 1.8);
  for (let i = 0; i < 6; i += 1) {
    const spike = new Mesh(coneGeo(0.12, 0.6, 4), armorMat);
    const angle = (i / 6) * Math.PI * 2;
    spike.position.set(Math.cos(angle) * 0.55, 3.75, Math.sin(angle) * 0.55);
    spike.rotation.z = Math.cos(angle) * 0.5;
    spike.rotation.x = Math.sin(angle) * 0.5;
    spikes.add(spike);
    const tip = new Mesh(coneGeo(0.05, 0.16, 4), spikeTipMat);
    tip.position.set(Math.cos(angle) * 0.55, 4.05, Math.sin(angle) * 0.55);
    spikes.add(tip);
  }
  spikes.visible = false;
  body.add(spikes);

  const shieldMat = new MeshStandardMaterial({
    color: cssColor(CYAN),
    emissive: cssColor(CYAN),
    emissiveIntensity: 1.1,
    transparent: true,
    opacity: 0.18,
    side: 2,
    depthWrite: false,
  });
  const shield = new Mesh(new SphereGeometry(3.4, 24, 18), shieldMat);
  shield.position.y = 1.9;
  shield.scale.setScalar(FIGURE_SCALE);
  shield.visible = false;
  root.add(shield);

  const shieldRingMat = glow(CYAN, 1.4, 0.5);
  const shieldRing = new Mesh(
    new TorusGeometry(3.4, 0.06, 6, 40),
    shieldRingMat,
  );
  shieldRing.rotation.x = Math.PI / 2;
  shieldRing.position.y = 1.9;
  shieldRing.scale.setScalar(FIGURE_SCALE);
  shieldRing.visible = false;
  root.add(shieldRing);

  return {
    root,
    body,
    torso,
    head,
    armL,
    armR,
    capePivot,
    coreMat,
    eyeMat,
    shield,
    shieldMat,
    shieldRing,
    shieldRingMat,
    spikes,
    cape,
    capeMat,
    capeAngle: 0,
    capeVel: 0,
    attackW: 0,
    lastKind: null,
  };
}

export function attachBoss(registry: SceneRegistry): () => void {
  const rig = buildRig();
  rig.root.visible = false;
  registry.entities.add(rig.root);
  registry.setObject("boss", rig.root);

  const detach = registry.addUpdater(({ world, time, delta }) => {
    const boss = world.boss;
    if (!boss || boss.id !== "dread") {
      rig.root.visible = false;
      return;
    }
    rig.root.visible = true;
    syncBoss(rig, boss, time, delta);
  });

  return () => {
    detach();
    registry.entities.remove(rig.root);
    // Shared geometry/materials live in the materials.ts caches; only the
    // per-rig effect materials are owned and disposed here.
    rig.coreMat.dispose();
    rig.eyeMat.dispose();
    rig.shieldMat.dispose();
    rig.shieldRingMat.dispose();
    rig.capeMat.dispose();
  };
}

function syncBoss(rig: BossRig, boss: Boss, time: number, delta: number): void {
  const dt = Math.max(0, Math.min(0.05, delta));
  const pos = worldToScene(boss.x, boss.y);
  rig.root.position.set(pos.x, 0, pos.z);
  rig.root.rotation.y = -boss.facing + Math.PI / 2;

  const flash = boss.hitFlash > 0;
  const enraged = boss.phase === 3;
  const coreTint = enraged ? WARNING : DESTRUCTIVE;
  rig.coreMat.color.copy(cssColor(coreTint));
  rig.coreMat.emissive.copy(cssColor(coreTint));
  rig.coreMat.emissiveIntensity = (enraged ? 3 : 1.8) + (flash ? 2 : 0);
  rig.eyeMat.color.copy(cssColor(coreTint));
  rig.eyeMat.emissive.copy(cssColor(coreTint));
  rig.eyeMat.emissiveIntensity = enraged ? 3.4 : 2.4;

  rig.spikes.visible = enraged;
  if (enraged) rig.spikes.rotation.y = time * 1.4;

  rig.shield.visible = boss.shieldUp;
  rig.shieldMat.opacity = boss.shieldUp ? 0.16 + Math.sin(time * 4) * 0.05 : 0;
  rig.shieldRing.visible = boss.shieldUp;
  rig.shieldRing.scale.setScalar(
    FIGURE_SCALE * (1 + Math.sin(time * 3) * 0.03),
  );

  // Breathing: subtle chest expansion + spine sway.
  const breathe = Math.sin(time * 2) * 0.04;
  rig.body.scale.set(1 + breathe, 1 - breathe * 0.5, 1 + breathe);
  rig.torso.rotation.x = Math.sin(time * 1.1) * 0.02;
  rig.head.rotation.y = Math.sin(time * 0.7) * 0.06;
  rig.head.rotation.x = Math.sin(time * 0.9) * 0.02;

  // Attack: eased anticipation → strike → follow-through on the whole body.
  const anim = boss.attackAnim;
  if (anim) {
    if (rig.lastKind !== anim.kind) {
      rig.lastKind = anim.kind;
    }
    rig.attackW += (1 - rig.attackW) * damp(24, dt);
  } else {
    rig.attackW += (0 - rig.attackW) * damp(14, dt);
    if (rig.attackW < 0.01) rig.lastKind = null;
  }

  let bodyY = 0;
  let bodyX = 0;
  let armLX = 0;
  let armRX = 0;
  let headX = 0;
  if (anim && rig.attackW > 0.001) {
    const dur = Math.max(0.0001, anim.dur);
    const p = clamp01(1 - anim.t / dur);
    const windup = easeInOutCubic(clamp01(p / 0.3));
    const strike = easeOutQuad(clamp01((p - 0.3) / 0.4));
    const recover = easeInOutCubic(clamp01((p - 0.7) / 0.3));
    const swing = -windup + strike * 2 - recover;
    const overshoot = easeOutBack(clamp01((p - 0.6) / 0.4));
    const w = rig.attackW;

    if (anim.kind === "slam") {
      // Rear back, then drive both gauntlets down.
      const crouch = windup * (1 - strike) * w;
      const drive = Math.max(0, swing) * w;
      bodyY = -crouch * 0.18 - drive * 0.22 + overshoot * 0.03;
      bodyX = -crouch * 0.12 + drive * 0.22;
      armLX = -crouch * 0.9 - drive * 1.4;
      armRX = -crouch * 0.9 - drive * 1.4;
      headX = drive * 0.15;
    } else if (anim.kind === "summon") {
      // Rise and raise both arms to call minions.
      const rise = Math.max(0, swing) * w;
      bodyY = rise * 0.3;
      bodyX = -rise * 0.1;
      armLX = -rise * 1.6;
      armRX = -rise * 1.6;
      headX = -rise * 0.2;
    } else {
      // shot: a forward thrust with the right gauntlet.
      const thrust = swing * w;
      bodyX = -thrust * 0.12;
      armRX = -thrust * 1.3;
      armLX = thrust * 0.3;
      headX = -thrust * 0.1;
    }
  }
  rig.body.position.y = bodyY;
  rig.body.rotation.x = bodyX;
  rig.armL.rotation.x = armLX;
  rig.armR.rotation.x = armRX;
  rig.head.rotation.x += headX;

  // Cape: damped spring toward a target driven by body motion + breathing.
  const capeTarget =
    0.12 +
    Math.sin(time * 1.6) * 0.08 +
    bodyX * 0.8 +
    Math.sin(time * 0.9) * 0.03;
  const capeAccel = (capeTarget - rig.capeAngle) * 55 - rig.capeVel * 8;
  rig.capeVel += capeAccel * dt;
  rig.capeAngle += rig.capeVel * dt;
  rig.capePivot.rotation.x = rig.capeAngle;
  rig.capePivot.rotation.z = Math.sin(time * 1.2) * 0.03;
}
