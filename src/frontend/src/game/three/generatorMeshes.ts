import { worldToScene } from "@/game/city";
import {
  ARMOR_DARK,
  SUCCESS,
  WARNING,
  cssColor,
  matte,
  tokenColor,
} from "@/game/three/materials";
import type { SceneRegistry } from "@/game/three/registry";
import type { Generator } from "@/game/types";
import {
  BoxGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  OctahedronGeometry,
  RingGeometry,
} from "three";

/**
 * Quest objectives: the three power generators that hold Dr. Dread's force
 * field in phase 2. Each is a glowing pylon with a floating core; the core
 * shifts from warning amber to success green as the hero drains it, then the
 * pylon collapses and its ring goes dark.
 */

interface GeneratorRig {
  root: Group;
  core: Mesh;
  coreMat: MeshStandardMaterial;
  ring: Mesh;
  ringMat: MeshStandardMaterial;
  pylon: Mesh;
}

const WARNING_COLOR = cssColor(WARNING);
const SUCCESS_COLOR = cssColor(SUCCESS);

function buildRig(): GeneratorRig {
  const root = new Group();
  const pylon = new Mesh(
    new CylinderGeometry(0.5, 0.7, 1.6, 6),
    matte(ARMOR_DARK),
  );
  pylon.position.y = 0.8;
  root.add(pylon);
  const coreMat = new MeshStandardMaterial({
    color: cssColor(WARNING),
    emissive: cssColor(WARNING),
    emissiveIntensity: 1.6,
    roughness: 0.3,
  });
  const core = new Mesh(new OctahedronGeometry(0.42, 0), coreMat);
  core.position.y = 2.1;
  root.add(core);
  const ringMat = new MeshStandardMaterial({
    color: cssColor(WARNING),
    emissive: cssColor(WARNING),
    emissiveIntensity: 1.2,
    transparent: true,
    opacity: 0.7,
    side: 2,
  });
  const ring = new Mesh(new RingGeometry(0.9, 1.15, 28), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.05;
  root.add(ring);
  const cap = new Mesh(new BoxGeometry(1.1, 0.16, 1.1), matte(ARMOR_DARK));
  cap.position.y = 1.62;
  root.add(cap);
  return { root, core, coreMat, ring, ringMat, pylon };
}

export function attachGenerators(registry: SceneRegistry): () => void {
  const pool: GeneratorRig[] = [];
  const active = new Map<number, GeneratorRig>();

  const acquire = (): GeneratorRig => {
    const rig = pool.pop() ?? buildRig();
    rig.root.visible = true;
    registry.entities.add(rig.root);
    return rig;
  };

  const detach = registry.addUpdater(({ world, time }) => {
    const generators = world.boss?.generators ?? [];
    const seen = new Set<number>();
    for (const gen of generators) {
      seen.add(gen.id);
      let rig = active.get(gen.id);
      if (!rig) {
        rig = acquire();
        active.set(gen.id, rig);
      }
      syncGenerator(rig, gen, time);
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
        if (mesh.geometry) mesh.geometry.dispose();
      });
      rig.coreMat.dispose();
      rig.ringMat.dispose();
    }
    active.clear();
    pool.length = 0;
  };
}

function syncGenerator(rig: GeneratorRig, gen: Generator, time: number): void {
  const pos = worldToScene(gen.x, gen.y);
  rig.root.position.set(pos.x, 0, pos.z);
  const ratio = Math.max(0, gen.hp / gen.maxHp);
  const tint = WARNING_COLOR.clone().lerp(SUCCESS_COLOR, 1 - ratio);
  rig.coreMat.color.copy(tint);
  rig.coreMat.emissive.copy(tint);
  rig.coreMat.emissiveIntensity = gen.destroyed ? 0.2 : 1.2 + (1 - ratio) * 1.6;
  rig.ringMat.color.copy(tint);
  rig.ringMat.emissive.copy(tint);
  rig.ringMat.opacity = gen.destroyed ? 0.15 : 0.55 + Math.sin(time * 5) * 0.2;

  if (gen.destroyed) {
    rig.core.visible = false;
    rig.pylon.scale.y = 0.35;
    rig.pylon.position.y = 0.28;
    rig.ring.scale.setScalar(0.7);
    return;
  }
  rig.core.visible = true;
  rig.pylon.scale.y = 1;
  rig.pylon.position.y = 0.8;
  rig.core.rotation.y = time * 1.6;
  rig.core.position.y = 2.1 + Math.sin(time * 2.4 + gen.id) * 0.12;
  rig.ring.scale.setScalar(1 + Math.sin(time * 3 + gen.id) * 0.06);
}

export const GENERATOR_TINT = tokenColor("--warning", WARNING);
