import { worldToScene } from "@/game/city";
import {
  CYAN,
  DESTRUCTIVE,
  MAGENTA,
  WARNING,
  cssColor,
  glow,
} from "@/game/three/materials";
import type { SceneRegistry } from "@/game/three/registry";
import type { Effect } from "@/game/types";
import {
  ConeGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  type MeshStandardMaterial,
  RingGeometry,
  SphereGeometry,
} from "three";

/**
 * Combat effects: hit sparks, ability bursts, ultimate shockwaves and boss
 * beams. Each effect is a pooled emissive rig that expands and fades over its
 * short life. The engine's effect color is mapped onto the rig's material so
 * the 3D flash matches the ability that produced it.
 */

interface EffectRig {
  root: Group;
  ring: Mesh;
  ringMat: MeshStandardMaterial;
  core: Mesh;
  coreMat: MeshStandardMaterial;
  beam: Mesh;
  beamMat: MeshStandardMaterial;
}

function buildRig(): EffectRig {
  const root = new Group();
  const ringMat = glow(CYAN, 1.8, 0.9);
  const ring = new Mesh(new RingGeometry(0.6, 1, 32), ringMat);
  ring.rotation.x = -Math.PI / 2;
  root.add(ring);
  const coreMat = glow(CYAN, 2.4, 0.85);
  const core = new Mesh(new SphereGeometry(0.5, 12, 10), coreMat);
  core.position.y = 1;
  root.add(core);
  const beamMat = glow(WARNING, 2, 0.8);
  const beam = new Mesh(new CylinderGeometry(0.12, 0.3, 1, 8), beamMat);
  beam.rotation.z = Math.PI / 2;
  beam.position.y = 1.3;
  beam.visible = false;
  root.add(beam);
  return { root, ring, ringMat, core, coreMat, beam, beamMat };
}

export function attachEffects(registry: SceneRegistry): () => void {
  const pool: EffectRig[] = [];
  const active = new Map<number, EffectRig>();

  const acquire = (): EffectRig => {
    const rig = pool.pop() ?? buildRig();
    rig.root.visible = true;
    registry.entities.add(rig.root);
    return rig;
  };

  const detach = registry.addUpdater(({ world, time }) => {
    const seen = new Set<number>();
    for (const effect of world.effects) {
      seen.add(effect.id);
      let rig = active.get(effect.id);
      if (!rig) {
        rig = acquire();
        active.set(effect.id, rig);
      }
      syncEffect(rig, effect, time);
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
      rig.ringMat.dispose();
      rig.coreMat.dispose();
      rig.beamMat.dispose();
    }
    active.clear();
    pool.length = 0;
  };
}

function syncEffect(rig: EffectRig, effect: Effect, time: number): void {
  const pos = worldToScene(effect.x, effect.y);
  const progress = 1 - effect.life / effect.maxLife;
  const radius = Math.max(0.6, effect.radius * 0.1);
  rig.root.position.set(pos.x, 0, pos.z);

  const tint = effect.color;
  rig.ringMat.color.copy(cssColor(tint));
  rig.ringMat.emissive.copy(cssColor(tint));
  rig.coreMat.color.copy(cssColor(tint));
  rig.coreMat.emissive.copy(cssColor(tint));

  if (effect.kind === "hit") {
    rig.ring.visible = false;
    rig.beam.visible = true;
    rig.beamMat.color.copy(cssColor(tint));
    rig.beamMat.emissive.copy(cssColor(tint));
    rig.beam.scale.setScalar(1 + progress * 1.6);
    rig.beamMat.opacity = 0.9 * (1 - progress);
    rig.core.visible = true;
    rig.core.scale.setScalar(0.4 + progress * 0.8);
    rig.coreMat.opacity = 0.9 * (1 - progress);
    return;
  }

  rig.beam.visible = false;
  rig.ring.visible = true;
  rig.core.visible = true;
  const isUltimate = effect.radius >= 140;
  const grow = isUltimate ? 1.6 : 1;
  rig.ring.scale.setScalar(0.4 + progress * radius * grow);
  rig.ring.position.y = 0.06;
  rig.ringMat.opacity = 0.85 * (1 - progress);
  rig.core.scale.setScalar(0.5 + progress * radius * 0.5);
  rig.core.position.y = 0.8 + Math.sin(time * 10) * 0.1;
  rig.coreMat.opacity = 0.8 * (1 - progress);
  rig.root.rotation.y = time * 2;
}

export const EFFECT_TINTS = { CYAN, MAGENTA, WARNING, DESTRUCTIVE };
