import {
  type CameraMode,
  type CityRenderer,
  createCityRenderer,
} from "@/game/three/cityRenderer";
import { attachCombatEntities } from "@/game/three/combatEntities";
import { attachHero, detachHero } from "@/game/three/heroMesh";
import type { SceneRegistry } from "@/game/three/registry";
import type { HeroId, World } from "@/game/types";

/**
 * Thin adapter between the gameplay loop (useGame.ts) and the three.js city
 * renderer. `useGame` creates one `SceneView` per mounted arena, calls
 * `render(world, dt)` each frame, and `dispose()` on unmount.
 *
 * The hero figure and every combat entity (enemies, civilians, generators,
 * projectiles, effects, Dr. Dread) register their own pooled meshes and
 * per-frame updaters through `renderer.registry`.
 */
export interface SceneView {
  /** True when WebGL is active; false means the static fallback is shown. */
  readonly active: boolean;
  /** Scene registry for adding entity meshes (null when WebGL is unavailable). */
  readonly registry: SceneRegistry | null;
  render: (world: World, delta: number) => void;
  /** Switch the camera between third-person follow and first-person. */
  setCameraMode: (mode: CameraMode) => void;
  /**
   * Swap the visible hero rig for a different hero mid-run. Disposes the
   * current rig and attaches the new one; a no-op when WebGL is unavailable.
   */
  setHero: (heroId: HeroId) => void;
  dispose: () => void;
}

export function createSceneView(
  container: HTMLElement,
  heroId: HeroId,
): SceneView {
  const renderer: CityRenderer | null = createCityRenderer(container);
  if (!renderer) {
    return {
      active: false,
      registry: null,
      render: () => undefined,
      setCameraMode: () => undefined,
      setHero: () => undefined,
      dispose: () => undefined,
    };
  }

  let detachHeroRig = attachHero(renderer.registry, heroId);
  const detachCombat = attachCombatEntities(renderer.registry);

  return {
    active: true,
    registry: renderer.registry,
    render: (world, delta) => renderer.render(world, delta),
    setCameraMode: (mode) => renderer.setCameraMode(mode),
    setHero: (nextHeroId) => {
      detachHero(detachHeroRig);
      detachHeroRig = attachHero(renderer.registry, nextHeroId);
    },
    dispose: () => {
      detachCombat();
      detachHero(detachHeroRig);
      renderer.dispose();
    },
  };
}
