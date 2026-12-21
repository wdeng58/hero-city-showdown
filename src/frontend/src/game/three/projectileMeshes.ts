import { worldToScene } from "@/game/city";
import { CYAN, DESTRUCTIVE, cssColor, glow } from "@/game/three/materials";
import type { SceneRegistry } from "@/game/three/registry";
import type { Projectile } from "@/game/types";
import {
  Group,
  Mesh,
  type MeshStandardMaterial,
  SphereGeometry,
  TorusGeometry,
} from "three";

/**
 * Projectiles: glowing energy orbs. Hero shots are cyan with a spinning halo;
 * hostile boss shots are red with a trailing ring. Meshes are pooled and
 * reused as the engine adds and removes shots.
 */

interface ShotRig {
  root: Group;
  orb: Mesh;
  halo: Mesh;
  orbMat: MeshStandardMaterial;
  haloMat: MeshStandardMaterial;
}

function buildRig(): ShotRig {
  const root = new Group();
  const orbMat = glow(CYAN, 2.2);
  const orb = new Mesh(new SphereGeometry(0.22, 10, 8), orbMat);
  root.add(orb);
  const haloMat = glow(CYAN, 1.4, 0.7);
  const halo = new Mesh(new TorusGeometry(0.34, 0.05, 6, 16), haloMat);
  root.add(halo);
  return { root, orb, halo, orbMat, haloMat };
}

export function attachProjectiles(registry: SceneRegistry): () => void {
  const pool: ShotRig[] = [];
  const active = new Map<number, ShotRig>();

  const acquire = (): ShotRig => {
    const rig = pool.pop() ?? buildRig();
    rig.root.visible = true;
    registry.entities.add(rig.root);
    return rig;
  };

  const detach = registry.addUpdater(({ world, time }) => {
    const seen = new Set<number>();
    for (const shot of world.projectiles) {
      seen.add(shot.id);
      let rig = active.get(shot.id);
      if (!rig) {
        rig = acquire();
        active.set(shot.id, rig);
      }
      syncShot(rig, shot, time);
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
      rig.orbMat.dispose();
      rig.haloMat.dispose();
    }
    active.clear();
    pool.length = 0;
  };
}

function syncShot(rig: ShotRig, shot: Projectile, time: number): void {
  const pos = worldToScene(shot.x, shot.y);
  const lift = shot.hostile ? 1.5 : 1.2;
  rig.root.position.set(pos.x, lift, pos.z);
  const tint = shot.hostile ? DESTRUCTIVE : CYAN;
  rig.orbMat.color.copy(cssColor(tint));
  rig.orbMat.emissive.copy(cssColor(tint));
  rig.haloMat.color.copy(cssColor(tint));
  rig.haloMat.emissive.copy(cssColor(tint));
  const scale = shot.hostile ? 1.35 : 1;
  rig.root.scale.setScalar(scale);
  rig.halo.rotation.x = time * 6;
  rig.halo.rotation.y = time * 4;
  rig.orb.scale.setScalar(1 + Math.sin(time * 20 + shot.id) * 0.12);
}
