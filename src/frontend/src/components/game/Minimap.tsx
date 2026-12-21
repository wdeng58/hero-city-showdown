import type { MinimapState } from "@/game/types";

/**
 * Corner minimap. Draws the player, enemies (bosses larger), civilians and
 * quest markers from `HudState.minimap` world coordinates, scaled into a small
 * panel. Sits bottom-right, above the other overlays and clear of the
 * top-right badge column.
 */
export function Minimap({ minimap }: { minimap: MinimapState }) {
  const enemyCount = minimap.enemies.length;
  return (
    <aside
      data-testid="minimap"
      data-ocid="arena.minimap"
      aria-label="Minimap"
      className="hud-panel hud-ink clip-corner w-[10.5rem] rounded-md p-2"
    >
      <div className="flex items-center justify-between">
        <h2 className="font-mono text-[0.6rem] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
          Minimap
        </h2>
        <span
          data-testid="minimap-enemies"
          className="font-mono text-[0.6rem] font-bold text-accent"
        >
          Enemies {enemyCount}
        </span>
      </div>

      <div className="relative mt-1.5 aspect-[16/9] overflow-hidden rounded-sm border border-border bg-[oklch(var(--city-sky))]">
        <div
          className="absolute inset-0 opacity-40"
          aria-hidden="true"
          style={{
            backgroundImage:
              "linear-gradient(oklch(var(--city-asphalt)) 1px, transparent 1px), linear-gradient(90deg, oklch(var(--city-asphalt)) 1px, transparent 1px)",
            backgroundSize: "25% 25%",
          }}
        />
        {minimap.quests.map((quest) => (
          <Dot
            key={`quest-${quest.x}-${quest.y}`}
            x={quest.x}
            y={quest.y}
            className="bg-warning"
            size={5}
          />
        ))}
        {minimap.civilians.map((civ) => (
          <Dot
            key={`civ-${civ.x}-${civ.y}`}
            x={civ.x}
            y={civ.y}
            className="bg-foreground"
            size={4}
          />
        ))}
        {minimap.enemies.map((enemy) => (
          <Dot
            key={`enemy-${enemy.x}-${enemy.y}-${enemy.boss ? "b" : "m"}`}
            x={enemy.x}
            y={enemy.y}
            className="bg-accent"
            size={enemy.boss ? 9 : 5}
          />
        ))}
        <Dot
          x={minimap.player.x}
          y={minimap.player.y}
          className="bg-primary ring-1 ring-primary-foreground"
          size={7}
        />
      </div>

      <ul className="mt-1.5 flex flex-wrap gap-x-2 gap-y-0.5 font-mono text-[0.5rem] uppercase tracking-[0.1em] text-muted-foreground">
        <LegendItem className="bg-primary" label="You" />
        <LegendItem className="bg-accent" label="Enemy" />
        <LegendItem className="bg-foreground" label="Civilian" />
        <LegendItem className="bg-warning" label="Quest" />
      </ul>
    </aside>
  );
}

function Dot({
  x,
  y,
  className,
  size,
}: {
  x: number;
  y: number;
  className: string;
  size: number;
}) {
  // World plane is 1280×720; clamp into the panel and scale to a percentage.
  const left = Math.max(0, Math.min(1, x / 1280)) * 100;
  const top = Math.max(0, Math.min(1, y / 720)) * 100;
  return (
    <span
      className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full ${className}`}
      style={{ left: `${left}%`, top: `${top}%`, width: size, height: size }}
    />
  );
}

function LegendItem({
  className,
  label,
}: { className: string; label: string }) {
  return (
    <li className="flex items-center gap-1">
      <span className={`inline-block h-1.5 w-1.5 rounded-full ${className}`} />
      {label}
    </li>
  );
}
