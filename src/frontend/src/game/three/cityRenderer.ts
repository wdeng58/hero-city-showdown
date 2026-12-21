import { worldToScene, worldToSceneLength } from "@/game/city";
import { buildCity, readCityPalette } from "@/game/three/cityScene";
import type {
  SceneFrame,
  SceneRegistry,
  SceneUpdater,
} from "@/game/three/registry";
import type { World } from "@/game/types";
import {
  ACESFilmicToneMapping,
  Color,
  DirectionalLight,
  FogExp2,
  Group,
  HemisphereLight,
  type Mesh,
  PerspectiveCamera,
  PointLight,
  SRGBColorSpace,
  Scene,
  Vector3,
  WebGLRenderer,
} from "three";

const CAMERA_FOV = 55;
const CAMERA_BACK = 12;
const CAMERA_UP = 9.5;
const CAMERA_LOOK_HEIGHT = 2.2;
const POSITION_LERP = 0.08;
const LOOK_LERP = 0.12;
const LEAD_DISTANCE = 2.5;

/** First-person camera tuning: head height, forward offset and wider FOV. */
const FP_FOV = 72;
const FP_HEAD_HEIGHT = 2.6;
const FP_FORWARD = 0.35;
const FP_LOOK_AHEAD = 6;
const FP_LOOK_DROP = 0.4;
const FP_MIN_HEIGHT = 0.6;
const FP_POSITION_LERP = 0.35;
const FP_LOOK_LERP = 0.4;

/** Camera perspective: the default third-person follow or first-person view. */
export type CameraMode = "third" | "first";

export interface CityRenderer {
  /** Stable hook for the next task to add entity meshes. */
  registry: SceneRegistry;
  /** Draw one frame from the current world state. */
  render: (world: World, delta: number) => void;
  /** Switch between the third-person follow and first-person camera. */
  setCameraMode: (mode: CameraMode) => void;
  /** Resize the drawing buffer to the container's CSS size. */
  resize: () => void;
  /** Release every WebGL resource and detach listeners. */
  dispose: () => void;
}

function createRegistry(scene: Scene): SceneRegistry {
  const city = new Group();
  city.name = "city-root";
  const entities = new Group();
  entities.name = "entities";
  scene.add(city, entities);
  const updaters = new Set<SceneUpdater>();
  const named = new Map<string, import("three").Object3D>();
  return {
    scene,
    city,
    entities,
    addUpdater: (updater) => {
      updaters.add(updater);
      return () => {
        updaters.delete(updater);
      };
    },
    runUpdaters: (frame) => {
      for (const updater of updaters) {
        // Isolate each updater: one throwing entity must not stop the world
        // step or freeze the rest of the scene for the frame.
        try {
          updater(frame);
        } catch (error) {
          console.error("Scene updater failed", error);
        }
      }
    },
    getObject: (name) => named.get(name),
    setObject: (name, object) => {
      named.set(name, object);
    },
  };
}

/**
 * Create a three.js renderer bound to `container`. Returns null when WebGL is
 * unavailable so the caller can fall back to a static backdrop.
 */
export function createCityRenderer(
  container: HTMLElement,
): CityRenderer | null {
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
    });
  } catch {
    return null;
  }
  if (!renderer.getContext()) {
    renderer.dispose();
    return null;
  }

  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const palette = readCityPalette();
  const scene = new Scene();
  scene.background = palette.sky;
  scene.fog = new FogExp2(palette.fog.getHex(), 0.006);

  const registry = createRegistry(scene);
  registry.city.add(buildCity(palette));

  const hemi = new HemisphereLight(palette.sky, palette.asphalt, 1.5);
  scene.add(hemi);
  const key = new DirectionalLight(new Color(0.98, 0.96, 0.92), 2.1);
  key.position.set(-18, 30, -12);
  scene.add(key);
  const fill = new DirectionalLight(palette.neonRim, 0.7);
  fill.position.set(16, 14, 20);
  scene.add(fill);
  const rim = new PointLight(palette.neonRim, 120, 80, 2);
  rim.position.set(14, 12, 18);
  scene.add(rim);

  const camera = new PerspectiveCamera(CAMERA_FOV, 1, 0.1, 400);
  const lookTarget = new Vector3(0, CAMERA_LOOK_HEIGHT, 0);
  const desiredPos = new Vector3();
  const desiredLook = new Vector3();
  let initialized = false;
  let cameraMode: CameraMode = "third";

  const setCameraMode = (mode: CameraMode) => {
    if (mode === cameraMode) return;
    cameraMode = mode;
    // Snap the next frame to the new framing instead of lerping across the
    // whole scene, which would sweep the camera through the city.
    initialized = false;
    camera.fov = mode === "first" ? FP_FOV : CAMERA_FOV;
    camera.updateProjectionMatrix();
  };

  const resize = () => {
    const width = container.clientWidth || 1;
    const height = container.clientHeight || 1;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  };
  resize();

  const canvas = renderer.domElement;
  canvas.style.display = "block";
  canvas.style.width = "100%";
  canvas.style.height = "100%";
  container.appendChild(canvas);

  const observer = new ResizeObserver(resize);
  observer.observe(container);

  let elapsed = 0;

  const render = (world: World, delta: number) => {
    elapsed += delta;
    const hero = worldToScene(world.player.x, world.player.y);
    const altitude = worldToSceneLength(world.player.z);
    const facing = world.player.facing;
    const leadX = facing.x * LEAD_DISTANCE;
    const leadZ = facing.y * LEAD_DISTANCE;

    if (cameraMode === "first") {
      // First-person: sit at the hero's head, look forward along facing. The
      // hero mesh stays visible but the camera sits just ahead of it so the
      // body is mostly out of frame. The head height includes the hero's
      // altitude so the view rises with the hero while flying.
      const headY = Math.max(FP_MIN_HEIGHT, FP_HEAD_HEIGHT) + altitude;
      desiredPos.set(
        hero.x + facing.x * FP_FORWARD,
        headY,
        hero.z + facing.y * FP_FORWARD,
      );
      desiredLook.set(
        hero.x + facing.x * FP_LOOK_AHEAD,
        headY - FP_LOOK_DROP,
        hero.z + facing.y * FP_LOOK_AHEAD,
      );

      if (!initialized) {
        camera.position.copy(desiredPos);
        lookTarget.copy(desiredLook);
        initialized = true;
      } else {
        camera.position.lerp(desiredPos, FP_POSITION_LERP);
        lookTarget.lerp(desiredLook, FP_LOOK_LERP);
      }
      camera.lookAt(lookTarget);
    } else {
      desiredPos.set(
        hero.x + leadX,
        CAMERA_UP + altitude,
        hero.z + CAMERA_BACK + leadZ,
      );
      desiredLook.set(
        hero.x + leadX * 0.6,
        CAMERA_LOOK_HEIGHT + altitude,
        hero.z + leadZ * 0.6,
      );

      if (!initialized) {
        camera.position.copy(desiredPos);
        lookTarget.copy(desiredLook);
        initialized = true;
      } else {
        camera.position.lerp(desiredPos, POSITION_LERP);
        lookTarget.lerp(desiredLook, LOOK_LERP);
      }
      camera.lookAt(lookTarget);
    }

    const frame: SceneFrame = { world, time: elapsed, delta };
    registry.runUpdaters(frame);

    renderer.render(scene, camera);
  };

  const dispose = () => {
    observer.disconnect();
    scene.traverse((object) => {
      const mesh = object as Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
      const material = mesh.material;
      if (Array.isArray(material)) {
        for (const entry of material) entry.dispose();
      } else if (material) {
        material.dispose();
      }
    });
    renderer.dispose();
    if (canvas.parentElement === container) container.removeChild(canvas);
  };

  return { registry, render, setCameraMode, resize, dispose };
}
