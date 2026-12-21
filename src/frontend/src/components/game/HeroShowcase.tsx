import { createHeroShowcase } from "@/game/three/heroShowcase";
import type { HeroId } from "@/game/types";
import { useEffect, useRef } from "react";

/**
 * Mounts the hero-select 3D showcase canvas and swaps the figure when the
 * selected hero changes. Falls back to a static silhouette when WebGL is
 * unavailable or the showcase fails to initialise, so a broken canvas can
 * never take down the hero-select screen.
 */
export function HeroShowcase({ heroId }: { heroId: HeroId }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const showcaseRef = useRef<ReturnType<typeof createHeroShowcase>>(null);
  // The figure the showcase is created with on mount. Kept in a ref so the
  // mount effect never depends on `heroId` and never recreates the WebGL
  // renderer on every hero selection (six cards share the browser's small
  // context budget; churn could starve the arena renderer).
  const initialHeroRef = useRef<HeroId>(heroId);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const showcase = createHeroShowcase(container, initialHeroRef.current);
    showcaseRef.current = showcase;
    return () => {
      showcase?.dispose();
      showcaseRef.current = null;
    };
  }, []);

  // Swap the figure in place when the selected hero changes. A null showcase
  // (WebGL unavailable) is a no-op, leaving the static fallback visible.
  useEffect(() => {
    showcaseRef.current?.setHero(heroId);
  }, [heroId]);

  return (
    <div
      ref={containerRef}
      data-testid="hero-showcase"
      aria-hidden="true"
      className="pointer-events-none absolute inset-0"
    />
  );
}
