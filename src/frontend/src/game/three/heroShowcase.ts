import {
  CYAN,
  boxGeo,
  cssColor,
  cylinderGeo,
  matte,
} from "@/game/three/materials";

import {
  type HeroAnimState,
  type HeroRig,
  animateHeroRig,
  buildHeroFigure,
  createHeroAnimState,
} from "@/game/three/heroMesh";
import type { HeroId } from "@/game/types";
import {
  ACESFilmicToneMapping,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  type MeshStandardMaterial,
  PerspectiveCamera,
  SRGBColorSpace,
  Scene,
  WebGLRenderer,
} from "three";

/**
 * Hero-select showcase: a slowly turning hero figure on a neon pedestal,
 * built from the same primitive vocabulary and proportions as the in-game rig
 * (7.5-head articulated body, face detail, per-hero costume layers) so the
 * selection screen reads as the entry to the 3D city. The figure is the exact
 * shared `buildHeroFigure` rig and is driven by the same `animateHeroRig`
 * idle motion as the arena, so the showcase and in-game figures animate
 * consistently. Geometry and materials come from the shared caches in
 * `materials.ts`; only the pedestal is owned and disposed here.
 */

export interface HeroShowcase {
  setHero: (id: HeroId) => void;
  dispose: () => void;
}

interface ShowcaseFigure {
  rig: HeroRig;
  anim: HeroAnimState;
  materials: MeshStandardMaterial[];
}

function buildFigure(id: HeroId): ShowcaseFigure {
  const { rig, materials } = buildHeroFigure(id);
  return { rig, anim: createHeroAnimState(), materials };
}

export function createHeroShowcase(
  container: HTMLElement,
  initial: HeroId,
): HeroShowcase | null {
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ antialias: true, alpha: true });
  } catch {
    return null;
  }
  if (!renderer.getContext()) {
    renderer.dispose();
    return null;
  }

  // Any failure past this point (context loss, geometry/material build, a
  // missing ResizeObserver) must degrade to the static fallback instead of
  // throwing out of the effect and unmounting the whole hero-select screen.
  try {
    return buildShowcase(renderer, container, initial);
  } catch (error) {
    console.error("Hero showcase failed to initialise", error);
    renderer.dispose();
    return null;
  }
}

function buildShowcase(
  renderer: WebGLRenderer,
  container: HTMLElement,
  initial: HeroId,
): HeroShowcase {
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;

  const scene = new Scene();
  const camera = new PerspectiveCamera(38, 1, 0.1, 60);
  camera.position.set(0, 2.4, 7.2);
  camera.lookAt(0, 1.4, 0);

  scene.add(
    new HemisphereLight(
      cssColor("oklch(0.72 0.06 265)"),
      cssColor("oklch(0.32 0.03 268)"),
      1.6,
    ),
  );
  const key = new DirectionalLight(cssColor("oklch(0.98 0.01 90)"), 2.2);
  key.position.set(-3, 6, 5);
  scene.add(key);
  const rim = new DirectionalLight(cssColor("oklch(0.84 0.17 198)"), 1.6);
  rim.position.set(4, 3, -4);
  scene.add(rim);

  const pedestal = new Mesh(
    cylinderGeo(1.6, 1.9, 0.3, 24),
    matte("oklch(0.34 0.04 266)"),
  );
  pedestal.position.y = -0.15;
  scene.add(pedestal);

  // The shared figure already applies FIGURE_SCALE to its root, so the
  // showcase only needs to spin it on the pedestal.
  const spin = new Group();
  scene.add(spin);

  let figure = buildFigure(initial);
  spin.add(figure.rig.root);

  const resize = () => {
    const width = container.clientWidth || 1;
    const height = container.clientHeight || 1;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  };
  resize();
  const observer = new ResizeObserver(resize);
  observer.observe(container);

  const canvas = renderer.domElement;
  canvas.style.display = "block";
  canvas.style.width = "100%";
  canvas.style.height = "100%";
  // The showcase sits inside the hero-select card button; the canvas must never
  // intercept the click that selects the hero.
  canvas.style.pointerEvents = "none";
  container.appendChild(canvas);

  let frame = 0;
  let elapsed = 0;
  let last = performance.now();
  const loop = (now: number) => {
    const delta = Math.min(0.05, (now - last) / 1000);
    last = now;
    elapsed += delta;
    spin.rotation.y = elapsed * 0.6;
    spin.position.y = Math.sin(elapsed * 1.6) * 0.06;
    // Same idle motion as the arena figure (no movement, no attack).
    animateHeroRig(figure.rig, figure.anim, {
      time: elapsed,
      delta,
      moving: false,
      speed: 0,
      attack: null,
      dodging: false,
      hit: 0,
    });
    renderer.render(scene, camera);
    frame = requestAnimationFrame(loop);
  };
  frame = requestAnimationFrame(loop);

  return {
    setHero: (id: HeroId) => {
      spin.remove(figure.rig.root);
      // Shared geometry/materials live in the materials.ts caches; only the
      // per-figure owned materials are disposed here.
      for (const material of figure.materials) {
        if (!material.userData.shared) material.dispose();
      }
      figure = buildFigure(id);
      spin.add(figure.rig.root);
    },
    dispose: () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      for (const material of figure.materials) {
        if (!material.userData.shared) material.dispose();
      }
      // The pedestal geometry comes from the shared `cylinderGeo` cache and is
      // reused by other rigs, so it must never be disposed here — only the
      // pedestal's own (uncached) material is owned by this showcase.
      (pedestal.material as MeshStandardMaterial).dispose();
      renderer.dispose();
      if (canvas.parentElement === container) container.removeChild(canvas);
    },
  };
}
