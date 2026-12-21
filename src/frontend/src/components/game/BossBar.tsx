import type { HudState } from "@/game/types";
import { cn } from "@/lib/utils";

export function BossBar({ hud }: { hud: HudState }) {
  const boss = hud.boss;
  if (!boss) return null;
  return (
    <div
      data-testid="boss-bar"
      className="hud-panel hud-ink rounded-md px-4 py-2"
    >
      <div className="flex items-center justify-between">
        <span
          data-testid="boss-name"
          className="font-display text-sm font-bold uppercase tracking-wide text-destructive"
        >
          {boss.name}
        </span>
        <span
          data-testid="boss-percent"
          className="font-mono text-sm font-bold text-foreground"
        >
          {boss.hpPercent}%
        </span>
      </div>
      <div className="mt-1 h-4 overflow-hidden rounded-sm bg-[oklch(var(--boss-track))]">
        <div
          className="bar-segmented h-full bg-gradient-boss transition-[width] duration-150"
          style={{ width: `${boss.hpPercent}%` }}
        />
      </div>
      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
        <span
          data-testid="boss-phase"
          className="font-mono text-[0.65rem] font-semibold uppercase tracking-[0.15em] text-warning"
        >
          {boss.phaseLabel}
        </span>
        <span
          data-testid="boss-minions"
          className="font-mono text-[0.65rem] font-semibold text-accent"
        >
          Summons: {boss.minionName}
        </span>
        {boss.id === "dread" && boss.phase === 2 && (
          <span
            data-testid="generators"
            className="font-mono text-[0.65rem] font-semibold text-primary"
          >
            Generators destroyed {boss.generatorsDestroyed} / 3
          </span>
        )}
        {boss.id === "dread" && boss.shieldUp && (
          <span className="font-mono text-[0.6rem] uppercase tracking-[0.15em] text-primary">
            Force field active
          </span>
        )}
      </div>
    </div>
  );
}

export function BossGate({
  unlocked,
  onChallenge,
}: {
  unlocked: boolean;
  onChallenge: () => void;
}) {
  return (
    <div
      data-testid="boss-gate"
      className={cn(
        "hud-panel hud-ink flex flex-wrap items-center justify-between gap-3 rounded-md px-4 py-2.5",
        unlocked ? "border-success/60" : "border-warning/40",
      )}
    >
      <p
        className={cn(
          "font-mono text-[0.7rem] font-semibold uppercase tracking-[0.12em]",
          unlocked ? "text-success" : "text-warning",
        )}
      >
        {unlocked
          ? "Bosses unlocked — Iron Kraken, Voltage, then Dr. Dread"
          : "Bosses locked — complete all side quests"}
      </p>
      <button
        type="button"
        data-testid="challenge-boss"
        data-ocid="arena.challenge_button"
        disabled={!unlocked}
        onClick={onChallenge}
        className={cn(
          "clip-corner px-5 py-2 font-display text-sm font-bold uppercase tracking-wide transition-smooth focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          unlocked
            ? "bg-gradient-boss text-foreground hover:brightness-110"
            : "cursor-not-allowed bg-muted text-muted-foreground",
        )}
      >
        Challenge the Bosses
      </button>
    </div>
  );
}
