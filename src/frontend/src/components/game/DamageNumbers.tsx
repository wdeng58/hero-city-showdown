import { worldToScene } from "@/game/city";
import type { DamageNumber } from "@/game/types";
import { cn } from "@/lib/utils";

/**
 * Floating damage pop-ups over the arena canvas. Each number is projected from
 * its world coordinate to a screen position using the same world→scene mapping
 * the 3D renderer uses, then nudged up and faded out as it ages. Cyan for a
 * normal hit, magenta for a crit (combo-tier) hit.
 *
 * The projection is a lightweight top-down approximation of the camera: the
 * play area is a 128×72 scene block, so a world point maps linearly into the
 * viewport. This keeps the numbers anchored to the hit location without
 * coupling the HUD to the three.js camera each frame.
 */
export function DamageNumbers({ numbers }: { numbers: DamageNumber[] }) {
  if (numbers.length === 0) return null;
  return (
    <div
      data-testid="damage-numbers"
      data-ocid="arena.damage_numbers"
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      {numbers.map((number) => {
        const scene = worldToScene(number.x, number.y);
        // Scene block spans x ∈ [-64, 64], z ∈ [-36, 36]; map to 0..1.
        const left = (scene.x + 64) / 128;
        const top = (scene.z + 36) / 72;
        const progress = Math.min(1, number.age / 1);
        const rise = progress * 34;
        const opacity = 1 - progress * progress;
        const scale = number.crit ? 1.25 : 1;
        return (
          <span
            key={number.id}
            className={cn(
              "absolute -translate-x-1/2 -translate-y-1/2 font-display font-bold tabular-nums drop-shadow-[0_2px_0_oklch(0.1_0.02_268)]",
              number.crit
                ? "text-[oklch(var(--accent))]"
                : "text-[oklch(var(--primary))]",
            )}
            style={{
              left: `${left * 100}%`,
              top: `${top * 100}%`,
              transform: `translate(-50%, calc(-50% - ${rise}px)) scale(${scale})`,
              opacity,
              fontSize: number.crit ? "1.5rem" : "1.1rem",
              textShadow: number.crit
                ? "0 0 10px oklch(var(--accent) / 0.8)"
                : "0 0 8px oklch(var(--primary) / 0.7)",
            }}
          >
            {number.amount}
          </span>
        );
      })}
    </div>
  );
}
