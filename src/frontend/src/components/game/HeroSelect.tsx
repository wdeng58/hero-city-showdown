import { HeroShowcase } from "@/components/game/HeroShowcase";
import { SkillTreePanel } from "@/components/game/SkillTreePanel";
import { HERO_ACCENT } from "@/components/guide/accents";
import { HEROES } from "@/components/guide/data";
import { BOSS_LINEUP, getKit } from "@/game/heroes";
import type { Progress } from "@/game/progress";
import type { HeroId } from "@/game/types";
import { cn } from "@/lib/utils";

const CONTROLS = [
  { keys: "W A S D", label: "Move" },
  { keys: "J / Click", label: "Attack" },
  { keys: "Q", label: "Ability 1" },
  { keys: "E", label: "Ability 2" },
  { keys: "Space", label: "Ultimate" },
  { keys: "Shift", label: "Dodge roll" },
  { keys: "F", label: "Switch hero" },
  { keys: "P", label: "Toggle first person view" },
  { keys: "R", label: "Toggle flight" },
];

function StatBar({
  label,
  value,
  accentText,
}: {
  label: string;
  value: number;
  accentText: string;
}) {
  return (
    <div className="flex items-center gap-2">
      <span className="w-16 shrink-0 font-mono text-[0.6rem] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
        {label}
      </span>
      <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
        <span
          className={cn(
            "block h-full rounded-full",
            accentText.replace("text-", "bg-"),
          )}
          style={{ width: `${value}%` }}
        />
      </span>
      <span className="w-7 shrink-0 text-right font-mono text-xs font-semibold text-foreground">
        {value}
      </span>
    </div>
  );
}

export function HeroSelect({
  selected,
  secondHero,
  progress,
  onSelect,
  onSelectSecond,
  onProgressChange,
  onStart,
}: {
  selected: HeroId;
  secondHero: HeroId | null;
  progress: Progress;
  onSelect: (id: HeroId) => void;
  onSelectSecond: (id: HeroId) => void;
  onProgressChange: (next: Progress) => void;
  onStart: () => void;
}) {
  return (
    <div className="relative min-h-screen overflow-hidden bg-gradient-subtle">
      <div
        className="halftone pointer-events-none absolute inset-0"
        aria-hidden="true"
      />
      <div className="relative mx-auto max-w-6xl px-4 py-10">
        <header className="text-center">
          <p className="font-mono text-xs font-semibold uppercase tracking-[0.25em] text-accent">
            New Metropolis · Night Shift
          </p>
          <h1
            data-testid="game-title"
            className="mt-3 font-display text-4xl font-bold tracking-tight md:text-6xl"
          >
            Hero City Showdown
          </h1>
          <p className="mt-3 text-base text-muted-foreground">
            Pick your hero. Save New Metropolis.
          </p>
        </header>

        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {HEROES.map((hero, index) => {
            const accent = HERO_ACCENT[hero.id];
            const kit = getKit(hero.id);
            const isSelected = selected === hero.id;
            return (
              <button
                key={hero.id}
                type="button"
                data-testid={`hero-card-${hero.id}`}
                data-ocid={`hero.card.${index + 1}`}
                aria-pressed={isSelected}
                onClick={() => onSelect(hero.id)}
                className={cn(
                  "group relative flex cursor-pointer flex-col overflow-hidden rounded-lg border bg-card p-4 text-left shadow-hero-card transition-smooth hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  isSelected
                    ? "border-primary ring-2 ring-primary"
                    : cn("border-border", accent.glow),
                )}
              >
                <span
                  className={cn("absolute inset-x-0 top-0 h-1", accent.stripe)}
                />
                <div className="relative mb-3 h-40 overflow-hidden rounded-md border border-border/60 bg-[oklch(var(--city-sky))]">
                  <div
                    className="absolute inset-0 bg-[radial-gradient(80%_70%_at_50%_30%,oklch(var(--city-fog)),oklch(var(--city-sky)))]"
                    aria-hidden="true"
                  />
                  <HeroShowcase heroId={hero.id} />
                  <span
                    className={cn(
                      "absolute inset-x-0 bottom-0 h-0.5",
                      accent.stripe,
                    )}
                    aria-hidden="true"
                  />
                </div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="font-display text-xl font-bold tracking-tight">
                      {hero.name}
                    </h2>
                    <p
                      className={cn(
                        "font-mono text-[0.6rem] uppercase tracking-[0.15em]",
                        accent.text,
                      )}
                    >
                      {hero.role}
                    </p>
                  </div>
                  {isSelected && (
                    <span className="rounded-full bg-primary px-2 py-0.5 font-mono text-[0.55rem] font-bold uppercase text-primary-foreground">
                      Selected
                    </span>
                  )}
                </div>

                <div className="mt-3 space-y-1.5 border-y border-border/60 py-3">
                  {hero.stats.map((stat) => (
                    <StatBar
                      key={stat.label}
                      label={stat.label}
                      value={stat.value}
                      accentText={accent.text}
                    />
                  ))}
                </div>

                <div className="mt-3 space-y-2">
                  <div>
                    <span className="font-mono text-[0.55rem] font-semibold uppercase tracking-[0.15em] text-muted-foreground">
                      Basic Attack
                    </span>
                    <p className="text-xs font-semibold text-foreground">
                      {hero.basicAttack.split(" — ")[0]}
                    </p>
                  </div>
                  {hero.abilities.map((ability, abilityIndex) => (
                    <div
                      key={ability.name}
                      className="flex items-center justify-between gap-2"
                    >
                      <span className="text-xs text-foreground">
                        <span className="font-mono text-[0.55rem] uppercase text-muted-foreground">
                          Ability {abilityIndex + 1}{" "}
                        </span>
                        {ability.name}
                      </span>
                      <span className="shrink-0 rounded-full bg-muted px-1.5 py-0.5 font-mono text-[0.55rem] font-semibold text-primary">
                        {ability.cooldown}
                      </span>
                    </div>
                  ))}
                  <div className="rounded-md border border-accent/40 bg-accent/10 px-2 py-1.5">
                    <span className="font-mono text-[0.55rem] font-semibold uppercase tracking-[0.15em] text-accent">
                      Ultimate
                    </span>
                    <p className="text-xs text-foreground">
                      {hero.ultimate.split(" — ")[0]}
                    </p>
                  </div>
                  <p className="font-mono text-[0.55rem] text-muted-foreground">
                    HP {kit.maxHealth} · SPD {kit.moveSpeed}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        <div className="mt-8 flex flex-col items-center gap-5">
          <section
            data-testid="second-hero-picker"
            data-ocid="hero.second_hero.section"
            aria-labelledby="second-hero-heading"
            className="hud-panel w-full max-w-3xl rounded-md p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2
                id="second-hero-heading"
                className="font-mono text-[0.65rem] font-semibold uppercase tracking-[0.2em] text-muted-foreground"
              >
                Second Hero
              </h2>
              <p
                data-testid="power-ups-unlocked"
                className="font-mono text-[0.6rem] font-semibold uppercase tracking-[0.12em] text-success"
              >
                Power-ups unlocked: {progress.unlockedPowerUps.length}
              </p>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Pick a partner to swap to mid-run with F.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {HEROES.map((hero, index) => {
                const accent = HERO_ACCENT[hero.id];
                const isSecond = secondHero === hero.id;
                const isPrimary = selected === hero.id;
                return (
                  <button
                    key={hero.id}
                    type="button"
                    data-testid={`second-hero-${hero.id}`}
                    data-ocid={`hero.second_hero.item.${index + 1}`}
                    aria-pressed={isSecond}
                    aria-disabled={isPrimary}
                    disabled={isPrimary}
                    title={
                      isPrimary
                        ? "Already your primary hero — pick a different partner."
                        : undefined
                    }
                    onClick={() => onSelectSecond(hero.id)}
                    className={cn(
                      "flex min-h-[2.5rem] items-center gap-2 rounded-md border bg-card px-3 py-1.5 text-left transition-smooth hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      isSecond
                        ? "border-primary ring-2 ring-primary"
                        : "border-border",
                      isPrimary && "cursor-not-allowed opacity-50",
                    )}
                  >
                    <span
                      className={cn("h-2 w-2 rounded-full", accent.stripe)}
                      aria-hidden="true"
                    />
                    <span className="font-display text-sm font-bold">
                      {hero.name}
                    </span>
                    {isSecond && (
                      <span className="rounded-full bg-primary px-1.5 py-0.5 font-mono text-[0.5rem] font-bold uppercase text-primary-foreground">
                        Selected
                      </span>
                    )}
                    {isPrimary && (
                      <span className="rounded-full bg-muted px-1.5 py-0.5 font-mono text-[0.5rem] font-bold uppercase text-muted-foreground">
                        Primary
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </section>

          <SkillTreePanel
            key={`primary-${selected}`}
            heroId={selected}
            progress={progress}
            onChange={onProgressChange}
          />

          {secondHero && (
            <SkillTreePanel
              key={`second-${secondHero}`}
              heroId={secondHero}
              progress={progress}
              onChange={onProgressChange}
              slot="second"
            />
          )}

          <button
            type="button"
            data-testid="start-run"
            data-ocid="hero.start_button"
            onClick={onStart}
            className="clip-corner bg-gradient-primary px-10 py-3 font-display text-xl font-bold uppercase tracking-wide text-primary-foreground transition-smooth hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Start Run
          </button>

          <section
            data-testid="boss-lineup"
            data-ocid="hero.boss_lineup.section"
            aria-labelledby="boss-lineup-heading"
            className="hud-panel w-full max-w-3xl rounded-md p-4"
          >
            <h2
              id="boss-lineup-heading"
              className="mb-3 text-center font-mono text-[0.65rem] font-semibold uppercase tracking-[0.2em] text-destructive"
            >
              Boss Lineup
            </h2>
            <ol className="grid gap-3 sm:grid-cols-3">
              {BOSS_LINEUP.map((boss, index) => (
                <li
                  key={boss.id}
                  data-ocid={`hero.boss_lineup.item.${index + 1}`}
                  className="relative overflow-hidden rounded-md border border-destructive/40 bg-card px-3 py-2.5"
                >
                  <span className="absolute inset-x-0 top-0 h-0.5 bg-gradient-boss" />
                  <span className="font-mono text-[0.55rem] uppercase tracking-[0.15em] text-muted-foreground">
                    Boss {index + 1} · {boss.location}
                  </span>
                  <p className="font-display text-lg font-bold tracking-tight">
                    {boss.name}
                  </p>
                  <p className="text-xs text-foreground">
                    <span className="font-mono text-[0.55rem] uppercase text-warning">
                      Signature{" "}
                    </span>
                    {boss.signature}
                  </p>
                  <p className="text-xs text-foreground">
                    <span className="font-mono text-[0.55rem] uppercase text-accent">
                      Minions{" "}
                    </span>
                    {boss.minionName}
                  </p>
                </li>
              ))}
            </ol>
          </section>

          <div className="hud-panel w-full max-w-2xl rounded-md p-4">
            <p className="mb-2 text-center font-mono text-[0.65rem] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
              Controls
            </p>
            <ul className="flex flex-wrap items-center justify-center gap-3">
              {CONTROLS.map((control) => (
                <li key={control.label} className="flex items-center gap-1.5">
                  <kbd className="rounded border border-border bg-muted px-2 py-1 font-mono text-[0.6rem] font-semibold text-foreground">
                    {control.keys}
                  </kbd>
                  <span className="text-xs text-muted-foreground">
                    {control.label}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
