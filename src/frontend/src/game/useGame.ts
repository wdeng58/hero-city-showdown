import {
  type InputState,
  buildHud,
  createBoss,
  createWorld,
  refreshHeroStats,
  stepWorld,
} from "@/game/engine";
import { SWITCH_COOLDOWN } from "@/game/heroes";
import { type Progress, loadProgress, partnerHeroFor } from "@/game/progress";
import { type SceneView, createSceneView } from "@/game/render";
import type { CameraMode } from "@/game/three/cityRenderer";
import type { HeroId, HeroKit, HudState, Screen } from "@/game/types";
import { useCallback, useEffect, useRef, useState } from "react";

const KEY_MAP: Record<string, keyof InputState> = {
  w: "up",
  arrowup: "up",
  s: "down",
  arrowdown: "down",
  a: "left",
  arrowleft: "left",
  d: "right",
  arrowright: "right",
  j: "attack",
  q: "ability1",
  e: "ability2",
  " ": "ultimate",
};

/** DOM mirror of the 3D scene state, updated at the HUD cadence (~10Hz). */
export interface SceneState {
  active: boolean;
  x: number;
  y: number;
  altitude: number;
}

export function useGame(
  hero: HeroKit | null,
  secondHeroId: HeroId | null,
  progress: Progress,
  screen: Screen,
  onStatusChange?: (status: "playing" | "victory" | "defeated") => void,
) {
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const worldRef = useRef(createWorld(hero ?? { ...EMPTY_KIT }));
  const inputRef = useRef<InputState>({
    up: false,
    down: false,
    left: false,
    right: false,
    attack: false,
    ability1: false,
    ability2: false,
    ultimate: false,
    descend: false,
    dodge: false,
    toggleFlight: false,
    aim: null,
    look: null,
  });
  const [hud, setHud] = useState<HudState>(() => buildHud(worldRef.current));
  const [sceneState, setSceneState] = useState<SceneState>({
    active: false,
    x: Math.round(worldRef.current.player.x),
    y: Math.round(worldRef.current.player.y),
    altitude: 0,
  });
  const statusRef = useRef<"playing" | "victory" | "defeated">("playing");
  const onStatusRef = useRef(onStatusChange);
  onStatusRef.current = onStatusChange;
  const [cameraMode, setCameraMode] = useState<CameraMode>("third");
  const cameraModeRef = useRef<CameraMode>(cameraMode);
  cameraModeRef.current = cameraMode;
  const viewRef = useRef<SceneView | null>(null);
  const progressRef = useRef<Progress>(progress);
  progressRef.current = progress;
  const secondHeroRef = useRef<HeroId | null>(secondHeroId);
  secondHeroRef.current = secondHeroId;
  /** The primary hero chosen for this run; switching toggles between it and the second. */
  const primaryHeroRef = useRef<HeroId>(hero?.id ?? "tech");

  const reset = useCallback((kit: HeroKit) => {
    primaryHeroRef.current = kit.id;
    // Drop any pending one-shot edge triggers from the previous run so a stale
    // R/P press cannot leak into the fresh world.
    inputRef.current.toggleFlight = false;
    worldRef.current = createWorld(kit);
    worldRef.current.progress = progressRef.current;
    // A run always has a second hero: fall back to a different roster hero
    // when the chosen partner is missing or equals the primary.
    const second = secondHeroRef.current;
    worldRef.current.secondHero =
      second && second !== kit.id ? second : partnerHeroFor(kit.id);
    statusRef.current = "playing";
    setHud(buildHud(worldRef.current));
  }, []);

  const startBoss = useCallback(() => {
    createBoss(worldRef.current);
    setHud(buildHud(worldRef.current));
  }, []);

  /**
   * Re-apply saved skill choices to the live run's active hero. Called after a
   * skill is chosen so persisted picks take effect without restarting the run.
   */
  const refreshStats = useCallback(() => {
    const world = worldRef.current;
    world.progress = loadProgress();
    refreshHeroStats(world, world.hero.id);
    setHud(buildHud(world));
  }, []);

  /**
   * Toggle the camera between third- and first-person. Shared by the P key and
   * the on-screen View button so both paths drive the same state.
   */
  const toggleCamera = useCallback(() => {
    setCameraMode((mode) => (mode === "third" ? "first" : "third"));
  }, []);

  /**
   * Fire a one-shot action from an on-screen button, mirroring the keyboard
   * mapping exactly. The flag is set true and left for the running simulation
   * to consume on its next step (stepWorld clears one-shot flags like dodge and
   * toggleFlight itself), so a tap is never lost to a timer that fires before a
   * frame runs. Held movement-style flags (attack/abilities/ultimate) are
   * released after a short window so they behave like a key tap.
   */
  const triggerAction = useCallback(
    (
      action:
        | "attack"
        | "ability1"
        | "ability2"
        | "ultimate"
        | "dodge"
        | "toggleFlight"
        | "toggleCamera",
    ) => {
      // Camera toggle is a React-state action, not an input flag.
      if (action === "toggleCamera") {
        toggleCamera();
        return;
      }
      // Flight is a one-shot edge trigger consumed by stepWorld (which clears
      // the flag itself), so it must not be released by the tap timer below.
      if (action === "toggleFlight") {
        inputRef.current.toggleFlight = true;
        return;
      }
      inputRef.current[action] = true;
      if (action === "dodge") return;
      window.setTimeout(() => {
        inputRef.current[action] = false;
      }, 90);
    },
    [toggleCamera],
  );

  useEffect(() => {
    // Reset the run whenever we are NOT in an active combat screen, so a run
    // cannot survive a return to hero select and no stale run state can
    // re-enter the arena. The boss screen keeps the run intact.
    if (hero && screen !== "arena" && screen !== "boss") {
      reset(hero);
    }
  }, [hero, screen, reset]);

  useEffect(() => {
    if (screen !== "arena" && screen !== "boss") return;
    const container = canvasRef.current;
    if (!container) return;

    const view: SceneView = createSceneView(
      container,
      worldRef.current.hero.id,
    );
    viewRef.current = view;
    view.setCameraMode(cameraModeRef.current);
    setSceneState((prev) => ({ ...prev, active: view.active }));

    /**
     * Mid-run hero switch (F): swap the active hero to the second hero and
     * back, keeping the player's position and health ratio. Blocked until the
     * switch cooldown ends. Re-attaches the hero mesh through SceneView.
     */
    const switchHero = () => {
      const world = worldRef.current;
      const second = world.secondHero;
      if (!second || world.status !== "playing") return;
      if (world.switchCooldown > 0) return;
      const nextId: HeroId =
        world.hero.id === second ? primaryHeroRef.current : second;
      const ratio =
        world.player.maxHp > 0 ? world.player.hp / world.player.maxHp : 1;
      // Re-read saved progress so the switched-in hero's chosen skills apply to
      // the live run, then re-derive its kit and skill stats.
      world.progress = loadProgress();
      refreshHeroStats(world, nextId);
      const nextKit = world.hero;
      world.player.maxHp = nextKit.maxHealth;
      world.player.hp = Math.max(1, Math.round(nextKit.maxHealth * ratio));
      world.switchCooldown = SWITCH_COOLDOWN;
      viewRef.current?.setHero(nextId);
      setHud(buildHud(world));
    };

    const onKeyDown = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      if (
        key === "p" &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey &&
        !isTextTarget(event.target)
      ) {
        event.preventDefault();
        if (event.repeat) return;
        toggleCamera();
        return;
      }
      if (
        key === "r" &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey &&
        !isTextTarget(event.target)
      ) {
        event.preventDefault();
        // One-shot edge trigger: ignore OS key-repeat so holding R toggles
        // flight exactly once instead of flickering on every repeat event.
        if (event.repeat) return;
        inputRef.current.toggleFlight = true;
        return;
      }
      if (
        key === "f" &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey &&
        !isTextTarget(event.target)
      ) {
        event.preventDefault();
        if (event.repeat) return;
        switchHero();
        return;
      }
      if (key === "shift") {
        // Shift is a dodge roll on the ground and descend while flying. Both
        // flags are set; the engine ignores the dodge while airborne.
        inputRef.current.dodge = true;
        inputRef.current.descend = true;
        return;
      }
      const mapped = KEY_MAP[key];
      if (mapped) {
        event.preventDefault();
        (inputRef.current[mapped] as boolean) = true;
      }
    };
    const onKeyUp = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      if (key === "shift") {
        inputRef.current.descend = false;
        return;
      }
      const mapped = KEY_MAP[key];
      if (mapped) {
        (inputRef.current[mapped] as boolean) = false;
      }
    };
    const onPointerMove = (event: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      const aim = {
        x: ((event.clientX - rect.left) / rect.width) * worldRef.current.width,
        y: ((event.clientY - rect.top) / rect.height) * worldRef.current.height,
      };
      inputRef.current.aim = aim;
      // First-person look direction: a stable unit vector from the hero to the
      // pointer, captured only on pointer movement so the camera does not drift
      // while the player walks with a still pointer.
      const player = worldRef.current.player;
      const dx = aim.x - player.x;
      const dy = aim.y - player.y;
      const len = Math.hypot(dx, dy);
      if (len > 1) inputRef.current.look = { x: dx / len, y: dy / len };
    };
    const onPointerDown = (event: PointerEvent) => {
      if (event.button !== 0) return;
      onPointerMove(event);
      inputRef.current.attack = true;
    };
    const onPointerUp = () => {
      inputRef.current.attack = false;
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    container.addEventListener("pointermove", onPointerMove);
    container.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointerup", onPointerUp);

    let frame = 0;
    let last = performance.now();
    let hudAccumulator = 0;

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const world = worldRef.current;
      world.switchCooldown = Math.max(0, world.switchCooldown - dt);
      stepWorld(world, inputRef.current, dt, cameraModeRef.current);
      try {
        view.render(world, dt);
      } catch (error) {
        console.error("Arena render failed", error);
      }
      hudAccumulator += dt;
      if (hudAccumulator >= 0.1) {
        hudAccumulator = 0;
        setHud(buildHud(world));
        setSceneState({
          active: view.active,
          x: Math.round(world.player.x),
          y: Math.round(world.player.y),
          altitude: Math.round(world.player.z),
        });
      }
      const status = world.status;
      if (status !== statusRef.current) {
        statusRef.current = status;
        setHud(buildHud(world));
        onStatusRef.current?.(status);
      }
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      container.removeEventListener("pointermove", onPointerMove);
      container.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointerup", onPointerUp);
      viewRef.current = null;
      view.dispose();
    };
  }, [screen, toggleCamera]);

  useEffect(() => {
    viewRef.current?.setCameraMode(cameraMode);
  }, [cameraMode]);

  return {
    canvasRef,
    hud,
    sceneState,
    cameraMode,
    reset,
    startBoss,
    refreshStats,
    triggerAction,
    toggleCamera,
  };
}

/** True when a key event originates from a text-entry control. */
function isTextTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    target.isContentEditable
  );
}

const EMPTY_KIT: HeroKit = {
  id: "tech",
  name: "Tech Hero",
  role: "Support",
  maxHealth: 100,
  moveSpeed: 200,
  basicDamage: 10,
  basicRange: 200,
  basicCooldown: 0.3,
  ability1: { name: "Ability 1", cooldown: 10, damage: 20, radius: 100 },
  ability2: { name: "Ability 2", cooldown: 15, damage: 20, radius: 100 },
  ultimate: { name: "Ultimate", damage: 40, radius: 150 },
  ultimateChargeSeconds: 16,
  canFly: true,
};
