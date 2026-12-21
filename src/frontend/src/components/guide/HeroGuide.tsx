import { HERO_ACCENT, MicroLabel } from "@/components/guide/accents";
import { HEROES, type Hero } from "@/components/guide/data";
import { cn } from "@/lib/utils";

function StatBar({
  label,
  value,
  accentText,
}: { label: string; value: number; accentText: string }) {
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

function HeroCard({ hero, index }: { hero: Hero; index: number }) {
  const accent = HERO_ACCENT[hero.id];
  return (
    <article
      data-ocid={`heroes.card.${index + 1}`}
      className={cn(
        "group relative flex flex-col overflow-hidden rounded-lg border border-border bg-card shadow-elevated transition-smooth hover:-translate-y-1",
        accent.glow,
      )}
    >
      <span className={cn("absolute inset-x-0 top-0 h-[3px]", accent.stripe)} />
      <div className="flex items-start justify-between gap-3 p-6 pb-4">
        <div>
          <h3 className="font-display text-2xl font-bold tracking-tight">
            {hero.name}
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">{hero.tagline}</p>
        </div>
        <span
          className={cn(
            "shrink-0 rounded-full border px-3 py-1 font-mono text-[0.6rem] font-semibold uppercase tracking-[0.15em]",
            accent.ring,
            accent.text,
          )}
        >
          {hero.role}
        </span>
      </div>

      <div className="space-y-2 border-y border-border/60 bg-muted/40 px-6 py-4">
        <MicroLabel>Stats</MicroLabel>
        {hero.stats.map((stat) => (
          <StatBar
            key={stat.label}
            label={stat.label}
            value={stat.value}
            accentText={accent.text}
          />
        ))}
      </div>

      <div className="flex flex-1 flex-col gap-3 p-6">
        <div>
          <MicroLabel>Basic Attack</MicroLabel>
          <p className="mt-1 text-sm text-foreground">{hero.basicAttack}</p>
        </div>

        {hero.abilities.map((ability, abilityIndex) => (
          <div
            key={ability.name}
            className="rounded-md border border-border/70 bg-muted/30 p-3"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[0.6rem] font-semibold uppercase tracking-[0.15em] text-muted-foreground">
                Ability {abilityIndex + 1}
              </span>
              <span className="rounded-full bg-muted px-2 py-0.5 font-mono text-[0.6rem] font-semibold text-primary">
                Cooldown: {ability.cooldown}
              </span>
            </div>
            <p className="mt-1.5 text-sm font-semibold text-foreground">
              {ability.name}
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
              {ability.description}
            </p>
          </div>
        ))}

        <div className="mt-auto rounded-md border border-accent/40 bg-accent/10 p-3">
          <MicroLabel className="text-accent">Ultimate</MicroLabel>
          <p className="mt-1 text-sm text-foreground">{hero.ultimate}</p>
        </div>
      </div>
    </article>
  );
}

export function HeroGuide() {
  return (
    <section
      id="heroes"
      aria-labelledby="heroes-heading"
      className="scroll-mt-20 border-b border-border bg-background py-20 md:py-28"
    >
      <div className="mx-auto max-w-6xl px-6">
        <div className="mb-12 max-w-2xl">
          <MicroLabel className="text-primary">Roster</MicroLabel>
          <h2
            id="heroes-heading"
            className="mt-3 font-display text-3xl font-bold tracking-tight md:text-5xl"
          >
            Hero Guide
          </h2>
          <p className="mt-4 text-base text-muted-foreground">
            Four heroes, four playstyles. Every kit is built around a basic
            attack, two cooldown abilities and a fight-turning ultimate.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          {HEROES.map((hero, index) => (
            <HeroCard key={hero.id} hero={hero} index={index} />
          ))}
        </div>
      </div>
    </section>
  );
}
