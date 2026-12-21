import { MicroLabel } from "@/components/guide/accents";
import { DISTRICTS } from "@/components/guide/data";
import { cn } from "@/lib/utils";

const ACCENT: Record<string, { stripe: string; text: string; border: string }> =
  {
    primary: {
      stripe: "bg-primary",
      text: "text-primary",
      border: "border-primary/40",
    },
    accent: {
      stripe: "bg-accent",
      text: "text-accent",
      border: "border-accent/40",
    },
    success: {
      stripe: "bg-success",
      text: "text-success",
      border: "border-success/40",
    },
    warning: {
      stripe: "bg-warning",
      text: "text-warning",
      border: "border-warning/40",
    },
    destructive: {
      stripe: "bg-destructive",
      text: "text-destructive",
      border: "border-destructive/50",
    },
  };

export function CityDistricts() {
  return (
    <section
      id="city"
      aria-labelledby="city-heading"
      className="scroll-mt-20 border-b border-border bg-muted/30 py-20 md:py-28"
    >
      <div className="mx-auto max-w-6xl px-6">
        <div className="mb-12 max-w-2xl">
          <MicroLabel className="text-primary">New Metropolis</MicroLabel>
          <h2
            id="city-heading"
            className="mt-3 font-display text-3xl font-bold tracking-tight md:text-5xl"
          >
            City Districts
          </h2>
          <p className="mt-4 text-base text-muted-foreground">
            Five zones frame every patrol, heist and showdown. Know the terrain
            before you drop in.
          </p>
        </div>

        <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {DISTRICTS.map((district, index) => {
            const accent = ACCENT[district.accent];
            return (
              <li
                key={district.id}
                data-ocid={`city.district.${index + 1}`}
                className={cn(
                  "group relative flex flex-col overflow-hidden rounded-lg border border-border bg-card p-6 shadow-elevated transition-smooth hover:-translate-y-1",
                  accent.border,
                )}
              >
                <span
                  className={cn(
                    "absolute inset-x-0 top-0 h-[3px]",
                    accent.stripe,
                  )}
                />
                <div className="flex items-start justify-between gap-3">
                  <h3 className="font-display text-xl font-bold tracking-tight">
                    {district.name}
                  </h3>
                  <span
                    className={cn(
                      "shrink-0 rounded-full border px-2.5 py-0.5 font-mono text-[0.6rem] font-semibold uppercase tracking-[0.15em]",
                      accent.border,
                      accent.text,
                    )}
                  >
                    {district.threat}
                  </span>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                  {district.description}
                </p>
                <div className="mt-5 flex items-center gap-2">
                  <MicroLabel>Threat Level</MicroLabel>
                  <span className="h-1 flex-1 overflow-hidden rounded-full bg-muted">
                    <span className={cn("block h-full w-2/3", accent.stripe)} />
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
