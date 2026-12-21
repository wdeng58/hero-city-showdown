import { MicroLabel } from "@/components/guide/accents";
import { BOSS_PHASES, QUESTS } from "@/components/guide/data";
import { BOSS_LINEUP } from "@/game/heroes";
import { cn } from "@/lib/utils";
import { AlertTriangle, Lock, Unlock } from "lucide-react";

interface BossGuideProps {
  completedCount: number;
}

export function BossGuide({ completedCount }: BossGuideProps) {
  const total = QUESTS.length;
  const unlocked = completedCount >= total;

  return (
    <section
      id="boss"
      aria-labelledby="boss-heading"
      className="scroll-mt-20 bg-background py-20 md:py-28"
    >
      <div className="mx-auto max-w-6xl px-6">
        <div className="mb-10 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <MicroLabel className="text-destructive">Boss Intel</MicroLabel>
            <h2
              id="boss-heading"
              className="mt-3 font-display text-3xl font-bold tracking-tight md:text-5xl"
            >
              Dr. Dread
            </h2>
            <p className="mt-4 text-base text-muted-foreground">
              The mastermind behind the city's chaos. Fight through Iron Kraken
              and Voltage first, then face his three phases.
            </p>
          </div>
          <span className="inline-flex items-center gap-2 rounded-full border border-destructive/50 bg-destructive/10 px-3 py-1 font-mono text-[0.65rem] font-semibold uppercase tracking-[0.15em] text-destructive">
            <AlertTriangle className="size-3.5" aria-hidden="true" />
            Extreme Threat
          </span>
        </div>

        <div className="relative overflow-hidden rounded-lg border border-destructive/40 bg-card p-6 shadow-elevated md:p-8">
          <div
            className="halftone pointer-events-none absolute inset-0 opacity-60"
            aria-hidden="true"
          />
          <div className="relative">
            <div className="flex items-center justify-between gap-4">
              <MicroLabel className="text-destructive">Boss Health</MicroLabel>
              <span
                data-ocid="boss.health_label"
                className="font-mono text-sm font-bold text-foreground"
              >
                100%
              </span>
            </div>
            <div
              data-ocid="boss.health_bar"
              role="img"
              aria-label="Dr. Dread boss health bar at 100 percent"
              className="mt-2 flex gap-1.5"
            >
              {[0, 1, 2].map((segment) => (
                <span
                  key={segment}
                  className="h-6 flex-1 animate-pulse-bar rounded-sm bg-gradient-boss shadow-[inset_0_0_0_1px_oklch(var(--destructive-foreground)/0.15)]"
                />
              ))}
            </div>

            <div
              data-ocid="boss.unlock_condition"
              className={cn(
                "mt-6 flex flex-col gap-2 rounded-md border px-4 py-3 sm:flex-row sm:items-center sm:justify-between",
                unlocked
                  ? "border-success/40 bg-success/10"
                  : "border-warning/40 bg-warning/10",
              )}
            >
              <div className="flex items-center gap-2">
                {unlocked ? (
                  <Unlock className="size-4 text-success" aria-hidden="true" />
                ) : (
                  <Lock className="size-4 text-warning" aria-hidden="true" />
                )}
                <MicroLabel
                  className={unlocked ? "text-success" : "text-warning"}
                >
                  Unlock Condition
                </MicroLabel>
              </div>
              <p className="text-sm font-medium text-foreground">
                Complete all side quests to unlock the boss gauntlet.
              </p>
              <span className="font-mono text-xs font-semibold text-muted-foreground">
                {completedCount} / {total} quests
              </span>
            </div>
          </div>
        </div>

        <ol
          data-ocid="boss.lineup.list"
          className="mt-6 grid gap-6 md:grid-cols-3"
        >
          {BOSS_LINEUP.map((boss, index) => (
            <li
              key={boss.id}
              data-ocid={`boss.lineup.item.${index + 1}`}
              className="rounded-lg border border-destructive/40 bg-card p-5 shadow-elevated"
            >
              <MicroLabel className="text-destructive">
                Boss {index + 1} · {boss.location}
              </MicroLabel>
              <h3 className="mt-2 font-display text-xl font-bold tracking-tight">
                {boss.name}
              </h3>
              <p className="mt-2 text-sm text-muted-foreground">
                Signature attack: {boss.signature}
              </p>
              <p className="text-sm text-muted-foreground">
                Summons: {boss.minionName}
              </p>
            </li>
          ))}
        </ol>

        <ol className="mt-6 grid gap-6 md:grid-cols-3">
          {BOSS_PHASES.map((phase, index) => (
            <li
              key={phase.id}
              data-ocid={`boss.phase.${index + 1}`}
              className="relative flex flex-col overflow-hidden rounded-lg border border-border bg-card p-6 shadow-elevated transition-smooth hover:-translate-y-1 hover:border-destructive/50"
            >
              <span className="absolute inset-x-0 top-0 h-[3px] bg-destructive" />
              <span className="font-mono text-[0.65rem] font-semibold uppercase tracking-[0.2em] text-destructive">
                Phase {index + 1}
              </span>
              <h3 className="mt-2 font-display text-lg font-bold tracking-tight">
                {phase.name}
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                {phase.behavior}
              </p>
              <div className="mt-4 rounded-md border border-primary/30 bg-primary/10 p-3">
                <MicroLabel className="text-primary">Counter</MicroLabel>
                <p className="mt-1 text-sm text-foreground">{phase.counter}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
