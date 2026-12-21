import { cn } from "@/lib/utils";

export const HERO_ACCENT: Record<
  string,
  { stripe: string; text: string; ring: string; glow: string }
> = {
  speedster: {
    stripe: "bg-[oklch(var(--hero-speedster))]",
    text: "text-[oklch(var(--hero-speedster))]",
    ring: "border-[oklch(var(--hero-speedster))]/40",
    glow: "group-hover:border-[oklch(var(--hero-speedster))]/70",
  },
  tank: {
    stripe: "bg-[oklch(var(--hero-tank))]",
    text: "text-[oklch(var(--hero-tank))]",
    ring: "border-[oklch(var(--hero-tank))]/40",
    glow: "group-hover:border-[oklch(var(--hero-tank))]/70",
  },
  blaster: {
    stripe: "bg-[oklch(var(--hero-blaster))]",
    text: "text-[oklch(var(--hero-blaster))]",
    ring: "border-[oklch(var(--hero-blaster))]/40",
    glow: "group-hover:border-[oklch(var(--hero-blaster))]/70",
  },
  tech: {
    stripe: "bg-[oklch(var(--hero-tech))]",
    text: "text-[oklch(var(--hero-tech))]",
    ring: "border-[oklch(var(--hero-tech))]/40",
    glow: "group-hover:border-[oklch(var(--hero-tech))]/70",
  },
  frostbite: {
    stripe: "bg-[oklch(var(--hero-frostbite))]",
    text: "text-[oklch(var(--hero-frostbite))]",
    ring: "border-[oklch(var(--hero-frostbite))]/40",
    glow: "group-hover:border-[oklch(var(--hero-frostbite))]/70",
  },
  shade: {
    stripe: "bg-[oklch(var(--hero-shade))]",
    text: "text-[oklch(var(--hero-shade))]",
    ring: "border-[oklch(var(--hero-shade))]/40",
    glow: "group-hover:border-[oklch(var(--hero-shade))]/70",
  },
};

export const DISTRICT_ACCENT: Record<string, { stripe: string; text: string }> =
  {
    primary: { stripe: "bg-primary", text: "text-primary" },
    accent: { stripe: "bg-accent", text: "text-accent" },
    success: { stripe: "bg-success", text: "text-success" },
    warning: { stripe: "bg-warning", text: "text-warning" },
    destructive: { stripe: "bg-destructive", text: "text-destructive" },
  };

export function MicroLabel({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "font-mono text-[0.65rem] font-semibold uppercase tracking-[0.2em] text-muted-foreground",
        className,
      )}
    >
      {children}
    </span>
  );
}
