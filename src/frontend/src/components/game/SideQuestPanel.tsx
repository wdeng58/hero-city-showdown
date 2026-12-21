import type { HudState } from "@/game/types";
import { cn } from "@/lib/utils";

/**
 * Derive the rescue-cage summary from HUD data that is already available.
 * `minimap.civilians` lists every unrescued civilian (i.e. still caged), and
 * the rescue quest's `progress` counts freed civilians, so the two together
 * give the caged / freed split without touching the engine.
 */
function cageSummary(hud: HudState): {
  caged: number;
  freed: number;
  total: number;
} | null {
  const rescue = hud.quests.find((quest) => quest.id === "civilians");
  if (!rescue) return null;
  const freed = Math.min(rescue.progress, rescue.target);
  const caged = hud.minimap.civilians.length;
  const total = caged + freed;
  if (total === 0) return null;
  return { caged, freed, total };
}

export function SideQuestPanel({ hud }: { hud: HudState }) {
  const cages = cageSummary(hud);
  return (
    <aside
      data-testid="side-quests"
      className="hud-panel hud-ink rounded-md p-4"
    >
      <h2 className="font-mono text-[0.65rem] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
        Side Quests
      </h2>
      <ul className="mt-3 space-y-2.5">
        {hud.quests.map((quest) => (
          <li key={quest.id} data-testid={`quest-${quest.id}`}>
            <div className="flex items-center justify-between gap-2">
              <span
                className={cn(
                  "text-xs font-semibold",
                  quest.done ? "text-success" : "text-foreground",
                )}
              >
                {quest.name}
              </span>
              <span
                className={cn(
                  "shrink-0 font-mono text-[0.65rem] font-bold",
                  quest.done ? "text-success" : "text-muted-foreground",
                )}
              >
                {quest.progress} / {quest.target}
              </span>
            </div>
            <div className="mt-1 h-1 overflow-hidden rounded-full bg-muted">
              <div
                className={cn(
                  "h-full",
                  quest.done ? "bg-success" : "bg-primary",
                )}
                style={{
                  width: `${Math.min(100, (quest.progress / quest.target) * 100)}%`,
                }}
              />
            </div>
            {quest.id === "civilians" && cages && (
              <p
                data-testid="cage-status"
                className="mt-1 font-mono text-[0.6rem] font-semibold uppercase tracking-[0.12em] text-muted-foreground"
              >
                Caged <span className="text-warning">{cages.caged}</span>
                {" · "}Freed <span className="text-success">{cages.freed}</span>
              </p>
            )}
          </li>
        ))}
      </ul>

      <div className="mt-4 border-t border-border pt-3">
        <h3 className="font-mono text-[0.6rem] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
          Power-ups
        </h3>
        {hud.powerUps.length === 0 ? (
          <p className="mt-1.5 text-[0.7rem] text-muted-foreground">None yet</p>
        ) : (
          <ul data-testid="power-ups" className="mt-1.5 space-y-1">
            {hud.powerUps.map((powerUp) => (
              <li
                key={powerUp.id}
                className="text-[0.7rem] font-semibold text-success"
              >
                {powerUp.name}
              </li>
            ))}
          </ul>
        )}
      </div>
    </aside>
  );
}
