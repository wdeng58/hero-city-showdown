import type { HudState } from "@/game/types";
import { cn } from "@/lib/utils";

/** Format a best time in seconds as `{m}:{ss}`, or "—" when none. */
function formatBestTime(seconds: number | null): string {
  if (seconds === null || !Number.isFinite(seconds)) return "—";
  const total = Math.max(0, Math.round(seconds));
  const minutes = Math.floor(total / 60);
  const secs = total % 60;
  return `${minutes}:${secs.toString().padStart(2, "0")}`;
}

export function ResultScreen({
  hud,
  bestTime,
  onPlayAgain,
}: {
  hud: HudState;
  bestTime: number | null;
  onPlayAgain: () => void;
}) {
  const victory = hud.status === "victory";
  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-gradient-subtle px-4">
      <div
        className="halftone pointer-events-none absolute inset-0"
        aria-hidden="true"
      />
      <div
        data-testid="result-screen"
        className="clip-corner animate-toast-in relative w-full max-w-md border border-border bg-card p-8 text-center shadow-elevated"
      >
        <p className="font-mono text-[0.65rem] font-semibold uppercase tracking-[0.25em] text-muted-foreground">
          {hud.heroName} · New Metropolis
        </p>
        <h1
          data-testid="result-title"
          className={cn(
            "mt-3 font-display text-5xl font-bold tracking-tight",
            victory ? "text-gradient-primary" : "text-destructive",
          )}
        >
          {victory ? "Victory" : "Defeated"}
        </h1>
        <p className="mt-3 text-sm text-muted-foreground">
          {victory
            ? "Iron Kraken, Voltage and Dr. Dread are down — the city breathes again."
            : "The villains overwhelmed you. Regroup and try again."}
        </p>

        <dl className="mt-6 grid grid-cols-2 gap-3 text-left">
          <div className="rounded-md bg-muted/50 p-3">
            <dt className="font-mono text-[0.55rem] uppercase tracking-[0.15em] text-muted-foreground">
              Wave reached
            </dt>
            <dd className="font-mono text-sm font-bold text-foreground">
              {hud.wave} of {hud.totalWaves}
            </dd>
          </div>
          <div className="rounded-md bg-muted/50 p-3">
            <dt className="font-mono text-[0.55rem] uppercase tracking-[0.15em] text-muted-foreground">
              Power-ups
            </dt>
            <dd className="font-mono text-sm font-bold text-foreground">
              {hud.powerUps.length} / 3
            </dd>
          </div>
          <div className="col-span-2 rounded-md bg-muted/50 p-3">
            <dt className="font-mono text-[0.55rem] uppercase tracking-[0.15em] text-muted-foreground">
              Best time
            </dt>
            <dd
              data-testid="best-time"
              className="font-mono text-sm font-bold text-foreground"
            >
              {formatBestTime(bestTime)}
            </dd>
          </div>
        </dl>

        <button
          type="button"
          data-testid="play-again"
          data-ocid="result.play_again_button"
          onClick={onPlayAgain}
          className="clip-corner mt-7 w-full bg-gradient-primary px-8 py-3 font-display text-lg font-bold uppercase tracking-wide text-primary-foreground transition-smooth hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Play Again
        </button>
      </div>
    </div>
  );
}
