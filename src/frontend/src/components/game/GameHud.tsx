import { COMBO } from "@/game/heroes";
import type { HudState } from "@/game/types";
import { cn } from "@/lib/utils";

/** Combo tier bonus-damage label, derived from the engine's COMBO tuning. */
function comboBonusLabel(tier: number): string {
  const entry = COMBO.tiers[tier - 1];
  return entry ? `Bonus damage x${entry.multiplier}` : "Bonus damage x1";
}

/**
 * On-screen combo counter. Always rendered so the HUD is complete from the
 * first frame of a run for every hero: it reads "Combo 0" before any hit lands
 * and shows the live count, tier and bonus text while a combo is active.
 */
function ComboCounter({ hud }: { hud: HudState }) {
  const active = hud.combo > 0;
  const window = COMBO.window;
  const remaining = active
    ? Math.max(0, Math.min(1, hud.comboTimer / window))
    : 0;
  return (
    <div
      data-testid="combo-counter"
      data-ocid="arena.combo_counter"
      className={cn(
        "hud-panel hud-ink clip-corner rounded-md px-3 py-2",
        active ? "border-primary/60" : "border-border",
      )}
    >
      <div className="flex items-baseline justify-between gap-2">
        <span
          className={cn(
            "font-display text-sm font-bold uppercase tracking-wide",
            active ? "text-primary" : "text-muted-foreground",
          )}
        >
          Combo {hud.combo}
        </span>
        <span className="font-mono text-[0.55rem] font-semibold uppercase tracking-[0.15em] text-muted-foreground">
          Tier {hud.comboTier}
        </span>
      </div>
      <p
        className={cn(
          "font-mono text-[0.6rem] font-semibold",
          active ? "text-accent" : "text-muted-foreground",
        )}
      >
        {active ? comboBonusLabel(hud.comboTier) : "Land hits to build combo"}
      </p>
      <div className="mt-1 h-1 overflow-hidden rounded-sm bg-muted">
        <div
          data-testid="combo-timer-bar"
          className="h-full bg-primary transition-[width] duration-100"
          style={{ width: `${remaining * 100}%` }}
        />
      </div>
    </div>
  );
}

function CooldownChip({
  label,
  name,
  remaining,
  total,
  testId,
}: {
  label: string;
  name: string;
  remaining: number;
  total: number;
  testId: string;
}) {
  const ready = remaining <= 0;
  const percent = total > 0 ? Math.round((1 - remaining / total) * 100) : 100;
  return (
    <div
      data-testid={testId}
      className={cn(
        "hud-panel hud-ink min-w-[92px] rounded-md px-2.5 py-1.5",
        ready ? "border-success/50" : "border-warning/50",
      )}
    >
      <p className="font-mono text-[0.55rem] font-semibold uppercase tracking-[0.15em] text-muted-foreground">
        {label}
      </p>
      <p className="truncate text-[0.7rem] font-semibold text-foreground">
        {name}
      </p>
      <p
        className={cn(
          "font-mono text-xs font-bold",
          ready ? "text-success" : "text-warning",
        )}
      >
        {ready ? "Ready" : `${remaining.toFixed(1)}s`}
        <span className="ml-1 text-[0.55rem] font-normal text-muted-foreground">
          {percent}%
        </span>
      </p>
    </div>
  );
}

export function GameHud({ hud }: { hud: HudState }) {
  const hpPercent = hud.maxHp > 0 ? (hud.hp / hud.maxHp) * 100 : 0;
  return (
    <div className="space-y-2">
      <div className="hud-panel hud-ink clip-corner rounded-md px-3 py-2">
        <div className="flex items-center justify-between gap-2">
          <span className="font-display text-sm font-bold uppercase tracking-wide">
            {hud.heroName}
          </span>
          <span
            data-testid="health-text"
            className="font-mono text-xs font-semibold text-foreground"
          >
            Health {hud.hp} / {hud.maxHp}
          </span>
        </div>
        <div className="mt-1 h-3 overflow-hidden rounded-sm bg-muted">
          <div
            data-testid="health-bar"
            className={cn(
              "bar-segmented h-full transition-[width] duration-150",
              hpPercent > 40 ? "bg-success" : "bg-destructive",
            )}
            style={{ width: `${hpPercent}%` }}
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <CooldownChip
          label="Ability 1 · Q"
          name={hud.ability1.name}
          remaining={hud.ability1.remaining}
          total={hud.ability1.total}
          testId="ability-1"
        />
        <CooldownChip
          label="Ability 2 · E"
          name={hud.ability2.name}
          remaining={hud.ability2.remaining}
          total={hud.ability2.total}
          testId="ability-2"
        />
        <div
          data-testid="ultimate-chip"
          className={cn(
            "hud-panel hud-ink min-w-[92px] rounded-md px-2.5 py-1.5",
            hud.ultimate.ready ? "border-success/50" : "border-warning/50",
          )}
        >
          <p className="font-mono text-[0.55rem] font-semibold uppercase tracking-[0.15em] text-muted-foreground">
            Ultimate
          </p>
          <p className="truncate text-[0.7rem] font-semibold text-foreground">
            {hud.ultimate.name}
          </p>
          <p
            data-testid="ultimate-percent"
            className={cn(
              "font-mono text-xs font-bold",
              hud.ultimate.ready ? "text-success" : "text-warning",
            )}
          >
            {hud.ultimate.percent}%
          </p>
        </div>
        <div
          data-testid="dodge-chip"
          data-ocid="arena.dodge_chip"
          className={cn(
            "hud-panel hud-ink min-w-[92px] rounded-md px-2.5 py-1.5",
            hud.dodgeReady ? "border-success/50" : "border-warning/50",
          )}
        >
          <p className="font-mono text-[0.55rem] font-semibold uppercase tracking-[0.15em] text-muted-foreground">
            Dodge
          </p>
          <p
            data-testid="dodge-status"
            className={cn(
              "font-mono text-xs font-bold",
              hud.dodgeReady ? "text-success" : "text-warning",
            )}
          >
            {hud.dodgeReady ? "Ready" : `${Math.ceil(hud.dodgeCooldown)}s`}
          </p>
        </div>
      </div>

      <ComboCounter hud={hud} />
    </div>
  );
}
