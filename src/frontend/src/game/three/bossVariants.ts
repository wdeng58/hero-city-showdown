import { FIGURE_SCALE, worldToScene } from "@/game/city";
import { ARMOR_DARK, cssColor, glow, matte } from "@/game/three/materials";
import type { SceneRegistry } from "@/game/three/registry";
import type { Boss } from "@/game/types";
import {
  BoxGeometry,
  CapsuleGeometry,
  ConeGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  type MeshStandardMaterial,
  OctahedronGeometry,
  RingGeometry,
  SphereGeometry,
  TorusGeometry,
} from "three";

/**
 * The two gauntlet bosses before Dr. Dread:
 * - Iron Kraken: a riveted steel dome on the harbor floor with eight curling
 *   tentacles and a glowing teal eye; its slam target is a red ground ring.
 * - Voltage: a hovering conductor core with lightning coils, a crackling halo
 *   and arcing prongs, pulsing electric yellow.
 */

const KRAKEN_STEEL = "oklch(0.45 0.04 220)";
const KRAKEN_TEAL = "oklch(0.78 0.13 190)";
const VOLT_YELLOW = "oklch(0.9 0.18 100)";
const VOLT_BLUE = "oklch(0.72 0.17 240)";
const SLAM_RED = "oklch(0.63 0.24 27)";

interface KrakenRig {
  root: Group;
  body: Group;
  tentacles: Group[];
  eyeMat: MeshStandardMaterial;
  steelMat: MeshStandardMaterial;
}

interface VoltageRig {
  root: Group;
  core: Mesh;
  coreMat: MeshStandardMaterial;
  halo: Group;
  prongs: Group;
}

function buildKraken(): KrakenRig {
  const root = new Group();
  root.scale.setScalar(FIGURE_SCALE);
  const body = new Group();
  root.add(body);
  const steelMat = matte(KRAKEN_STEEL, 0.35);
  steelMat.metalness = 0.8;
  const darkMat = matte(ARMOR_DARK);
  const eyeMat = glow(KRAKEN_TEAL, 2.2);

  const dome = new Mesh(
    new SphereGeometry(1.5, 20, 14, 0, Math.PI * 2, 0, Math.PI / 1.7),
    steelMat,
  );
  dome.position.y = 1.2;
  dome.scale.set(1, 1.15, 1);
  body.add(dome);
  const collar = new Mesh(new TorusGeometry(1.42, 0.14, 8, 28), darkMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 1.0;
  body.add(collar);
  for (let i = 0; i < 10; i += 1) {
    const a = (i / 10) * Math.PI * 2;
    const rivet = new Mesh(new SphereGeometry(0.08, 6, 4), darkMat);
    rivet.position.set(Math.cos(a) * 1.3, 2.0, Math.sin(a) * 1.3);
    body.add(rivet);
  }
  const eye = new Mesh(new SphereGeometry(0.42, 16, 12), eyeMat);
  eye.position.set(0, 2.0, 1.25);
  body.add(eye);
  const pupil = new Mesh(new BoxGeometry(0.12, 0.5, 0.06), darkMat);
  pupil.position.set(0, 2.0, 1.66);
  body.add(pupil);

  const tentacles: Group[] = [];
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    const arm = new Group();
    for (let seg = 0; seg < 4; seg += 1) {
      const piece = new Mesh(
        new CapsuleGeometry(0.22 - seg * 0.04, 0.45, 4, 8),
        seg % 2 === 0 ? steelMat : darkMat,
      );
      piece.rotation.x = Math.PI / 2;
      piece.position.set(0, 0.2 + seg * 0.08, 0.45 + seg * 0.5);
      arm.add(piece);
    }
    const tip = new Mesh(new ConeGeometry(0.1, 0.35, 6), eyeMat);
    tip.rotation.x = Math.PI / 2;
    tip.position.set(0, 0.5, 2.5);
    arm.add(tip);
    arm.position.set(Math.cos(a) * 1.0, 0.4, Math.sin(a) * 1.0);
    arm.rotation.y = Math.PI / 2 - a;
    root.add(arm);
    tentacles.push(arm);
  }
  return { root, body, tentacles, eyeMat, steelMat };
}

function buildVoltage(): VoltageRig {
  const root = new Group();
  root.scale.setScalar(FIGURE_SCALE);
  const coreMat = glow(VOLT_YELLOW, 2.2);
  const blueMat = glow(VOLT_BLUE, 1.6);
  const darkMat = matte(ARMOR_DARK);

  const core = new Mesh(new OctahedronGeometry(0.9, 0), coreMat);
  core.position.y = 2.4;
  root.add(core);
  for (const y of [1.6, 3.2]) {
    const coil = new Mesh(new CylinderGeometry(0.5, 0.5, 0.3, 14), darkMat);
    coil.position.y = y;
    root.add(coil);
    const band = new Mesh(new TorusGeometry(0.55, 0.06, 6, 20), blueMat);
    band.rotation.x = Math.PI / 2;
    band.position.y = y;
    root.add(band);
  }
  const halo = new Group();
  for (let i = 0; i < 3; i += 1) {
    const ring = new Mesh(
      new TorusGeometry(1.5 + i * 0.3, 0.05, 6, 36),
      i === 1 ? coreMat : blueMat,
    );
    ring.rotation.x = Math.PI / 2 + i * 0.5;
    halo.add(ring);
  }
  halo.position.y = 2.4;
  root.add(halo);
  const prongs = new Group();
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2;
    const prong = new Mesh(new ConeGeometry(0.12, 0.9, 5), coreMat);
    prong.position.set(Math.cos(a) * 1.1, 0, Math.sin(a) * 1.1);
    prong.rotation.z = -Math.cos(a) * 1.2;
    prong.rotation.x = Math.sin(a) * 1.2;
    prongs.add(prong);
  }
  prongs.position.y = 2.4;
  root.add(prongs);
  return { root, core, coreMat, halo, prongs };
}

export function attachBossVariants(registry: SceneRegistry): () => void {
  const kraken = buildKraken();
  const voltage = buildVoltage();
  const slamMat = glow(SLAM_RED, 1.8, 0.6);
  const slam = new Mesh(new RingGeometry(0.75, 1, 40), slamMat);
  slam.rotation.x = -Math.PI / 2;
  slam.visible = false;
  for (const object of [kraken.root, voltage.root, slam]) {
    object.visible = false;
    registry.entities.add(object);
  }

  const detach = registry.addUpdater(({ world, time }) => {
    const boss = world.boss;
    kraken.root.visible = boss?.id === "kraken";
    voltage.root.visible = boss?.id === "voltage";
    slam.visible = !!boss?.telegraph;
    if (!boss) return;
    if (boss.id === "kraken") syncKraken(kraken, boss, time);
    if (boss.id === "voltage") syncVoltage(voltage, boss, time);
    if (boss.telegraph) {
      const pos = worldToScene(boss.telegraph.x, boss.telegraph.y);
      slam.position.set(pos.x, 0.05, pos.z);
      const r = boss.telegraph.radius * 0.1;
      const fill = 1 - boss.telegraph.t / 1.1;
      slam.scale.setScalar(r * (0.4 + fill * 0.6));
      slamMat.opacity = 0.4 + Math.sin(time * 18) * 0.25;
    }
  });

  return () => {
    detach();
    for (const object of [kraken.root, voltage.root, slam]) {
      registry.entities.remove(object);
      object.traverse((child) => {
        const mesh = child as Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        const material = mesh.material;
        if (material && !Array.isArray(material)) material.dispose();
      });
    }
  };
}

function syncKraken(rig: KrakenRig, boss: Boss, time: number): void {
  const pos = worldToScene(boss.x, boss.y);
  rig.root.position.set(pos.x, 0, pos.z);
  rig.root.rotation.y = -boss.facing + Math.PI / 2;
  const flash = boss.hitFlash > 0;
  rig.eyeMat.emissiveIntensity = flash ? 4 : 2.2 + Math.sin(time * 3) * 0.4;
  rig.steelMat.emissive.copy(cssColor(flash ? SLAM_RED : KRAKEN_STEEL));
  rig.steelMat.emissiveIntensity = flash ? 0.9 : 0.05;
  const slamming = boss.attackAnim?.kind === "slam";
  const lift = boss.telegraph ? 0.6 : 0;
  for (const [i, arm] of rig.tentacles.entries()) {
    arm.rotation.x = slamming ? 0.4 : -lift + Math.sin(time * 2 + i) * 0.25;
  }
  rig.body.position.y = Math.sin(time * 1.5) * 0.08;
}

function syncVoltage(rig: VoltageRig, boss: Boss, time: number): void {
  const pos = worldToScene(boss.x, boss.y);
  rig.root.position.set(pos.x, 0.6 + Math.sin(time * 2) * 0.2, pos.z);
  const flash = boss.hitFlash > 0;
  const zap = boss.attackAnim?.kind === "shot";
  rig.core.rotation.y = time * 2;
  rig.core.rotation.x = time * 1.3;
  rig.coreMat.emissiveIntensity =
    (zap ? 4.5 : 2.2) + (flash ? 2 : 0) + Math.sin(time * 25) * 0.5;
  rig.halo.rotation.y = time * 1.6;
  rig.halo.rotation.z = Math.sin(time) * 0.3;
  rig.prongs.rotation.y = -time * 3;
  rig.core.scale.setScalar(zap ? 1.25 : 1);
}
