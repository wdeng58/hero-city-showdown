import { BossBar, BossGate } from "@/components/game/BossBar";
import { DamageNumbers } from "@/components/game/DamageNumbers";
import { GameHud } from "@/components/game/GameHud";
import { Minimap } from "@/components/game/Minimap";
import { SideQuestPanel } from "@/components/game/SideQuestPanel";
import { getKit } from "@/game/heroes";
import type { CameraMode } from "@/game/three/cityRenderer";
import type { HudState } from "@/game/types";
import type { SceneState } from "@/game/useGame";
import type { RefObject } from "react";

/**
 * Rescue-cage summary derived from HUD data already available: unrescued
 * civilians in `minimap.civilians` are still caged, and the rescue quest's
 * `progress` counts freed civilians. Returns null when the rescue quest is
 * done or there is nothing to show.
 */
function cageSummary(hud: HudState): {
  caged: number;
  freed: number;
} | null {
  const rescue = hud.quests.find((quest) => quest.id === "civilians");
  if (!rescue || rescue.done) return null;
  const freed = Math.min(rescue.progress, rescue.target);
  const caged = hud.minimap.civilians.length;
  if (caged + freed === 0) return null;
  return { caged, freed };
}

export function Arena({
  canvasRef,
  hud,
  sceneState,
  cameraMode,
  onChallenge,
  onAction,
}: {
  canvasRef: RefObject<HTMLDivElement | null>;
  hud: HudState;
  sceneState: SceneState;
  cameraMode: CameraMode;
  onChallenge: () => void;
  onAction: (
    action:
      | "attack"
      | "ability1"
      | "ability2"
      | "ultimate"
      | "dodge"
      | "toggleFlight"
      | "toggleCamera",
  ) => void;
}) {
  return (
    <div className="scene-root">
      <div
        ref={canvasRef}
        data-testid="arena-canvas"
        data-ocid="arena.canvas_target"
        aria-label="Hero City Showdown 3D city arena. Use WASD to move, J to attack, Q and E for abilities, Space for ultimate."
        className="absolute inset-0 touch-none overflow-hidden bg-[oklch(var(--city-sky))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {!sceneState.active && <CityFallback />}
        <div className="scene-vignette pointer-events-none absolute inset-0" />
        <DamageNumbers numbers={hud.damageNumbers} />
      </div>

      <div className="hud-overlay z-30">
        <div className="absolute left-3 top-3 z-10 w-[min(22rem,calc(100%-1.5rem))] motion-safe:animate-hud-settle">
          <GameHud hud={hud} />
        </div>

        <div className="absolute left-1/2 top-3 w-[min(30rem,calc(100%-1.5rem))] -translate-x-1/2 motion-safe:animate-hud-settle">
          {hud.boss ? (
            <BossBar hud={hud} />
          ) : (
            <div className="hud-panel hud-ink clip-corner flex flex-col items-center gap-1 rounded-md px-4 py-2">
              <div className="flex items-center justify-center gap-3">
                <span
                  data-testid="wave-text"
                  className="font-display text-sm font-bold uppercase tracking-wide text-primary"
                >
                  Wave {hud.wave} of {hud.totalWaves}
                </span>
                <span
                  data-testid="enemies-remaining"
                  className="font-mono text-[0.65rem] uppercase tracking-[0.12em] text-muted-foreground"
                >
                  Enemies remaining{" "}
                  <span className="font-bold text-foreground">
                    {hud.enemiesRemaining}
                  </span>
                </span>
              </div>
              {(() => {
                const cages = cageSummary(hud);
                if (!cages) return null;
                return (
                  <span
                    data-testid="cage-summary"
                    className="font-mono text-[0.6rem] uppercase tracking-[0.12em] text-muted-foreground"
                  >
                    Civilians caged{" "}
                    <span className="font-bold text-warning">
                      {cages.caged}
                    </span>
                    {" · "}freed{" "}
                    <span className="font-bold text-success">
                      {cages.freed}
                    </span>
                  </span>
                );
              })()}
            </div>
          )}
        </div>

        <div className="absolute right-3 top-3 flex w-[min(17rem,calc(100%-1.5rem))] flex-col items-end gap-2 motion-safe:animate-hud-settle">
          <SideQuestPanel hud={hud} />
          <SwitchChip hud={hud} />
          <span
            data-testid="camera-mode"
            data-ocid="arena.camera_mode"
            className="hud-panel hud-ink clip-corner rounded-md px-3 py-1 font-mono text-[0.6rem] font-semibold uppercase tracking-[0.15em] text-primary"
          >
            {cameraMode === "first"
              ? "View: First Person"
              : "View: Third Person"}
          </span>
          {hud.canFly ? (
            <span
              data-testid="flight-status"
              data-ocid="arena.flight_status"
              className={
                hud.flying
                  ? "hud-panel hud-ink clip-corner rounded-md px-3 py-1 font-mono text-[0.6rem] font-semibold uppercase tracking-[0.15em] text-success"
                  : "hud-panel hud-ink clip-corner rounded-md px-3 py-1 font-mono text-[0.6rem] font-semibold uppercase tracking-[0.15em] text-muted-foreground"
              }
            >
              {hud.flying ? "Flight: On" : "Flight: Off"}
            </span>
          ) : (
            <span
              data-testid="flight-status"
              data-ocid="arena.flight_status"
              className={
                hud.flightNotice > 0
                  ? "hud-panel hud-ink clip-corner motion-safe:animate-toast-in rounded-md border-warning/60 px-3 py-1 font-mono text-[0.6rem] font-semibold uppercase tracking-[0.15em] text-warning"
                  : "hud-panel hud-ink clip-corner rounded-md px-3 py-1 font-mono text-[0.6rem] font-semibold uppercase tracking-[0.15em] text-muted-foreground"
              }
            >
              Flight: Unavailable
            </span>
          )}
        </div>

        <div className="absolute inset-x-0 top-24 flex flex-col items-center gap-1.5 px-3">
          {hud.toasts.map((toast) => (
            <div
              key={toast.id}
              data-testid="toast"
              className="clip-corner motion-safe:animate-toast-in border border-success bg-[oklch(var(--hud-panel))] px-4 py-1.5 text-center"
            >
              <p className="font-display text-xs font-bold text-success">
                {toast.title}
              </p>
              <p className="font-mono text-[0.6rem] text-foreground">
                {toast.detail}
              </p>
            </div>
          ))}
        </div>

        <div className="absolute inset-x-3 bottom-3 flex flex-col items-center gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-col items-center gap-2 sm:items-start">
            <ActionCluster
              hud={hud}
              cameraMode={cameraMode}
              onAction={onAction}
            />
            <div className="hud-panel hud-ink rounded-md px-3 py-2">
              <p className="font-mono text-[0.55rem] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                Controls
              </p>
              <ul className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 font-mono text-[0.6rem] text-muted-foreground">
                <li>WASD / Arrows — Move</li>
                <li>J / Click — Attack</li>
                <li>Q — Ability 1 · E — Ability 2</li>
                <li>Space — Ultimate</li>
                <li>Shift — Dodge roll</li>
                <li>F — Switch hero</li>
                <li>P — Toggle first person view</li>
                <li>R — Toggle flight</li>
              </ul>
            </div>
          </div>

          <div className="w-full max-w-md sm:w-auto">
            <BossGate unlocked={hud.bossUnlocked} onChallenge={onChallenge} />
          </div>
        </div>

        <p
          data-testid="scene-state"
          data-ocid="arena.scene_state"
          className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 rounded-sm bg-[oklch(var(--hud-panel)/0.85)] px-2 py-0.5 font-mono text-[0.55rem] uppercase tracking-[0.15em] text-muted-foreground"
        >
          {sceneState.active
            ? "3D city scene active"
            : "3D city scene fallback"}
          {" · "}Hero X {sceneState.x} Y {sceneState.y}
          {sceneState.altitude > 0 ? ` Alt ${sceneState.altitude}` : ""}
        </p>

        <div className="absolute bottom-3 right-3 z-20">
          <Minimap minimap={hud.minimap} />
        </div>
      </div>
    </div>
  );
}

/** Mid-run hero switch chip: shows the second hero and cooldown state. */
function SwitchChip({ hud }: { hud: HudState }) {
  const secondName = hud.secondHero ? getKit(hud.secondHero).name : null;
  const ready = hud.switchReady && secondName !== null;
  return (
    <div
      data-testid="switch-chip"
      data-ocid="arena.switch_chip"
      className="hud-panel hud-ink clip-corner rounded-md px-3 py-1 text-right"
    >
      <p className="font-mono text-[0.55rem] font-semibold uppercase tracking-[0.15em] text-muted-foreground">
        Switch Hero · F
      </p>
      <p
        className={
          ready
            ? "font-mono text-[0.65rem] font-bold text-success"
            : "font-mono text-[0.65rem] font-bold text-warning"
        }
      >
        {secondName === null
          ? "No second hero"
          : ready
            ? "Ready"
            : `${Math.ceil(hud.switchCooldown)}s`}
      </p>
      {secondName !== null && (
        <p className="font-mono text-[0.55rem] text-foreground">{secondName}</p>
      )}
    </div>
  );
}

/** On-screen action buttons that mirror the J / Q / E / Space keys. */
function ActionCluster({
  hud,
  cameraMode,
  onAction,
}: {
  hud: HudState;
  cameraMode: CameraMode;
  onAction: (
    action:
      | "attack"
      | "ability1"
      | "ability2"
      | "ultimate"
      | "dodge"
      | "toggleFlight"
      | "toggleCamera",
  ) => void;
}) {
  const ultimateReady = hud.ultimate.ready;
  // Dodge is unavailable while rolling/on cooldown and while flying, matching
  // the engine's `!player.flying && dodgeCooldown <= 0 && dodgeTimer <= 0` gate.
  const dodgeAvailable = hud.dodgeReady && !hud.flying;
  return (
    <div
      data-ocid="arena.action_cluster"
      className="hud-panel hud-ink flex flex-wrap items-center gap-1.5 rounded-md px-2 py-1.5"
    >
      <button
        type="button"
        data-testid="attack-button"
        data-ocid="arena.attack_button"
        onClick={() => onAction("attack")}
        className="clip-corner min-h-[2.25rem] rounded-sm border border-primary/60 bg-primary/15 px-3 font-display text-[0.65rem] font-bold uppercase tracking-wide text-primary transition-colors hover:bg-primary/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:bg-primary/35"
      >
        Attack
      </button>
      <button
        type="button"
        data-testid="ability-1-button"
        data-ocid="arena.ability_1_button"
        onClick={() => onAction("ability1")}
        className="clip-corner min-h-[2.25rem] rounded-sm border border-border bg-muted/40 px-2.5 font-mono text-[0.6rem] font-semibold uppercase tracking-wide text-foreground transition-colors hover:bg-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:bg-muted"
      >
        Ability 1
      </button>
      <button
        type="button"
        data-testid="ability-2-button"
        data-ocid="arena.ability_2_button"
        onClick={() => onAction("ability2")}
        className="clip-corner min-h-[2.25rem] rounded-sm border border-border bg-muted/40 px-2.5 font-mono text-[0.6rem] font-semibold uppercase tracking-wide text-foreground transition-colors hover:bg-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:bg-muted"
      >
        Ability 2
      </button>
      <button
        type="button"
        data-testid="ultimate-button"
        data-ocid="arena.ultimate_button"
        onClick={() => onAction("ultimate")}
        className={
          ultimateReady
            ? "clip-corner min-h-[2.25rem] rounded-sm border border-success/60 bg-success/20 px-2.5 font-mono text-[0.6rem] font-semibold uppercase tracking-wide text-success transition-colors hover:bg-success/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:bg-success/40"
            : "clip-corner min-h-[2.25rem] rounded-sm border border-border bg-muted/40 px-2.5 font-mono text-[0.6rem] font-semibold uppercase tracking-wide text-muted-foreground transition-colors hover:bg-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:bg-muted"
        }
      >
        Ultimate
      </button>
      <button
        type="button"
        data-testid="dodge-button"
        data-ocid="arena.dodge_button"
        disabled={!dodgeAvailable}
        onPointerDown={(event) => {
          // Keep the arena's pointerdown (which sets attack) from also firing
          // when the Dodge button is pressed.
          event.stopPropagation();
        }}
        onClick={(event) => {
          event.stopPropagation();
          if (!dodgeAvailable) return;
          onAction("dodge");
        }}
        className={
          dodgeAvailable
            ? "clip-corner min-h-[2.25rem] rounded-sm border border-accent/60 bg-accent/15 px-2.5 font-mono text-[0.6rem] font-semibold uppercase tracking-wide text-accent transition-colors hover:bg-accent/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:bg-accent/35"
            : "clip-corner min-h-[2.25rem] cursor-not-allowed rounded-sm border border-border bg-muted/40 px-2.5 font-mono text-[0.6rem] font-semibold uppercase tracking-wide text-muted-foreground opacity-60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        }
      >
        Dodge
      </button>
      {hud.canFly && (
        <button
          type="button"
          data-testid="flight-button"
          data-ocid="arena.flight_button"
          aria-pressed={hud.flying}
          onPointerDown={(event) => {
            // Keep the arena's pointerdown (which sets attack) from also firing.
            event.stopPropagation();
          }}
          onClick={(event) => {
            event.stopPropagation();
            onAction("toggleFlight");
          }}
          className={
            hud.flying
              ? "clip-corner min-h-[2.25rem] rounded-sm border border-success/60 bg-success/20 px-2.5 font-mono text-[0.6rem] font-semibold uppercase tracking-wide text-success transition-colors hover:bg-success/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:bg-success/40"
              : "clip-corner min-h-[2.25rem] rounded-sm border border-border bg-muted/40 px-2.5 font-mono text-[0.6rem] font-semibold uppercase tracking-wide text-foreground transition-colors hover:bg-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:bg-muted"
          }
        >
          Flight
        </button>
      )}
      <button
        type="button"
        data-testid="camera-button"
        data-ocid="arena.camera_button"
        aria-pressed={cameraMode === "first"}
        onPointerDown={(event) => {
          // Keep the arena's pointerdown (which sets attack) from also firing.
          event.stopPropagation();
        }}
        onClick={(event) => {
          event.stopPropagation();
          onAction("toggleCamera");
        }}
        className="clip-corner min-h-[2.25rem] rounded-sm border border-primary/60 bg-primary/15 px-2.5 font-mono text-[0.6rem] font-semibold uppercase tracking-wide text-primary transition-colors hover:bg-primary/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:bg-primary/35"
      >
        View
      </button>
    </div>
  );
}

/** Styled static city backdrop shown when WebGL is unavailable. */
function CityFallback() {
  return (
    <div
      aria-hidden="true"
      className="absolute inset-0 overflow-hidden bg-[oklch(var(--city-sky))]"
    >
      <div className="absolute inset-x-0 bottom-0 h-1/2 bg-[linear-gradient(180deg,transparent,oklch(var(--city-asphalt)))]" />
      <div className="absolute inset-x-0 bottom-0 flex h-2/3 items-end justify-center gap-1 px-4">
        {FALLBACK_TOWERS.map((tower) => (
          <div
            key={tower.id}
            className="flex-1 rounded-t-sm border-t border-[oklch(var(--city-window-cyan)/0.5)] bg-[oklch(var(--city-building))]"
            style={{ height: `${tower.height}%` }}
          >
            <div className="grid h-full grid-cols-3 gap-1 p-1 opacity-70">
              {tower.windows.map((lit, index) => (
                <span
                  key={`${tower.id}-w${index}`}
                  className={
                    lit
                      ? "h-1.5 rounded-[1px] bg-[oklch(var(--city-window-cyan))]"
                      : "h-1.5 rounded-[1px] bg-[oklch(var(--city-building-dark))]"
                  }
                />
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="absolute inset-x-0 bottom-0 h-10 bg-[oklch(var(--city-asphalt))]" />
      <div className="absolute inset-x-0 bottom-0 h-1 bg-[oklch(var(--city-boundary))]" />
    </div>
  );
}

const FALLBACK_TOWERS = [
  { id: "t1", height: 62, windows: [true, false, true, true, false, true] },
  { id: "t2", height: 88, windows: [true, true, false, true, true, false] },
  { id: "t3", height: 74, windows: [false, true, true, false, true, true] },
  { id: "t4", height: 96, windows: [true, false, true, true, true, false] },
  { id: "t5", height: 68, windows: [true, true, true, false, false, true] },
  { id: "t6", height: 82, windows: [false, true, false, true, true, true] },
];
