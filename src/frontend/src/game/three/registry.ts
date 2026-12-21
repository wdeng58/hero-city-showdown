import type { World } from "@/game/types";
import type { Object3D, Scene } from "three";

/**
 * Scene registry — the stable hook the next task uses to add combat entity
 * meshes (hero, enemies, boss, projectiles, effects) without rewriting the
 * city scene.
 *
 * The renderer creates one `SceneRegistry` per mounted canvas and exposes it
 * through `CityRenderer.registry`. Each frame the renderer calls every
 * registered updater with the current world and timing, after the city and
 * camera have been updated. Updaters own their own meshes and may add them to
 * `registry.entities` (a group parented to the scene).
 */
export interface SceneFrame {
  /** Current gameplay world state (read-only for renderers). */
  world: World;
  /** Elapsed seconds since the renderer started. */
  time: number;
  /** Seconds since the previous frame (clamped). */
  delta: number;
}

export type SceneUpdater = (frame: SceneFrame) => void;

export interface SceneRegistry {
  /** Root scene. City geometry lives under `city`, entities under `entities`. */
  scene: Scene;
  /** Group holding all city block geometry (buildings, streets, props). */
  city: Object3D;
  /** Group for gameplay entity meshes; add hero/enemy/boss meshes here. */
  entities: Object3D;
  /** Register a per-frame updater. Returns an unsubscribe function. */
  addUpdater: (updater: SceneUpdater) => () => void;
  /** Run every registered updater for this frame. */
  runUpdaters: (frame: SceneFrame) => void;
  /** Look up a named object previously registered with `setObject`. */
  getObject: (name: string) => Object3D | undefined;
  /** Register a named object so other modules can find it. */
  setObject: (name: string, object: Object3D) => void;
}
