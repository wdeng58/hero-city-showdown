import { attachBoss } from "@/game/three/bossMesh";
import { attachBossVariants } from "@/game/three/bossVariants";
import { attachCivilians } from "@/game/three/civilianMeshes";
import { attachEffects } from "@/game/three/effectMeshes";
import { attachEnemies } from "@/game/three/enemyMeshes";
import { attachGenerators } from "@/game/three/generatorMeshes";
import { attachHazardMeshes } from "@/game/three/hazardMeshes";
import { attachProjectiles } from "@/game/three/projectileMeshes";
import type { SceneRegistry } from "@/game/three/registry";

/**
 * Attach every combat entity renderer to the scene registry. Each module owns
 * its own pooled meshes and per-frame updater; this just wires them together
 * and returns one detach function that disposes all of them on unmount.
 */
export function attachCombatEntities(registry: SceneRegistry): () => void {
  const detachers = [
    attachEnemies(registry),
    attachCivilians(registry),
    attachGenerators(registry),
    attachProjectiles(registry),
    attachEffects(registry),
    attachHazardMeshes(registry),
    attachBoss(registry),
    attachBossVariants(registry),
  ];
  return () => {
    for (const detach of detachers) detach();
  };
}
