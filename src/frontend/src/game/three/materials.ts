import {
  BoxGeometry,
  type BufferGeometry,
  CapsuleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  MeshStandardMaterial,
  SphereGeometry,
  TorusGeometry,
} from "three";

/**
 * Shared material factory for the 3D combat figures. Every figure module
 * builds its meshes from these so the whole cast shares one look: matte
 * low-poly bodies with a few emissive accents (visor, eyes, core, ring).
 *
 * All colors flow through `cssColor`, which understands the OKLCH design
 * tokens used across the app. three.js's own Color parser does not, so
 * passing an `oklch(...)` string straight to `new Color()` silently yields
 * white — the reason the whole scene used to render monochrome.
 */

const colorCache = new Map<string, Color>();

function clamp01(value: number): number {
  return value < 0 ? 0 : value > 1 ? 1 : value;
}

/** OKLCH → linear sRGB (Björn Ottosson's OKLab matrices). */
function oklchToLinearSrgb(
  l: number,
  c: number,
  hDeg: number,
): [number, number, number] {
  const h = (hDeg * Math.PI) / 180;
  const a = c * Math.cos(h);
  const b = c * Math.sin(h);

  const l_ = l + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = l - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = l - 0.0894841775 * a - 1.291485548 * b;

  const lc = l_ * l_ * l_;
  const mc = m_ * m_ * m_;
  const sc = s_ * s_ * s_;

  return [
    4.0767416621 * lc - 3.3077115913 * mc + 0.2309699292 * sc,
    -1.2684380046 * lc + 2.6097574011 * mc - 0.3413193965 * sc,
    -0.0041960863 * lc - 0.7034186147 * mc + 1.707614701 * sc,
  ];
}

function linearToSrgb(value: number): number {
  const v = clamp01(value);
  return v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055;
}

/** Parse the numeric body of an `oklch(...)` / `oklab(...)` string. */
function parseOklchArgs(
  body: string,
): { l: number; c: number; h: number } | null {
  const parts = body
    .replace(/\//g, " ")
    .split(/[\s,]+/)
    .filter((part) => part.length > 0);
  if (parts.length < 3) return null;
  const num = (raw: string, scale: number): number => {
    const value = Number.parseFloat(raw);
    return Number.isFinite(value) ? value * scale : Number.NaN;
  };
  const l = num(parts[0], parts[0].endsWith("%") ? 0.01 : 1);
  const c = num(parts[1], parts[1].endsWith("%") ? 0.004 : 1);
  const h = num(parts[2], 1);
  if (!Number.isFinite(l) || !Number.isFinite(c) || !Number.isFinite(h)) {
    return null;
  }
  return { l, c, h };
}

function oklchColor(l: number, c: number, h: number): Color {
  const [r, g, b] = oklchToLinearSrgb(l, c, h);
  return new Color(linearToSrgb(r), linearToSrgb(g), linearToSrgb(b));
}

function parseRgbArgs(body: string): Color | null {
  const parts = body
    .replace(/\//g, " ")
    .split(/[\s,]+/)
    .filter((part) => part.length > 0);
  if (parts.length < 3) return null;
  const channel = (raw: string): number => {
    const value = Number.parseFloat(raw);
    if (!Number.isFinite(value)) return Number.NaN;
    return raw.endsWith("%") ? value / 100 : value / 255;
  };
  const r = channel(parts[0]);
  const g = channel(parts[1]);
  const b = channel(parts[2]);
  if (!Number.isFinite(r) || !Number.isFinite(g) || !Number.isFinite(b)) {
    return null;
  }
  return new Color(clamp01(r), clamp01(g), clamp01(b));
}

function parseHslArgs(body: string): Color | null {
  const parts = body
    .replace(/\//g, " ")
    .split(/[\s,]+/)
    .filter((part) => part.length > 0);
  if (parts.length < 3) return null;
  const h = Number.parseFloat(parts[0]);
  const s = Number.parseFloat(parts[1]) / 100;
  const l = Number.parseFloat(parts[2]) / 100;
  if (!Number.isFinite(h) || !Number.isFinite(s) || !Number.isFinite(l)) {
    return null;
  }
  const hue = ((h % 360) + 360) % 360;
  const chroma = (1 - Math.abs(2 * l - 1)) * s;
  const hp = hue / 60;
  const x = chroma * (1 - Math.abs((hp % 2) - 1));
  let r = 0;
  let g = 0;
  let b = 0;
  if (hp < 1) [r, g, b] = [chroma, x, 0];
  else if (hp < 2) [r, g, b] = [x, chroma, 0];
  else if (hp < 3) [r, g, b] = [0, chroma, x];
  else if (hp < 4) [r, g, b] = [0, x, chroma];
  else if (hp < 5) [r, g, b] = [x, 0, chroma];
  else [r, g, b] = [chroma, 0, x];
  const m = l - chroma / 2;
  return new Color(clamp01(r + m), clamp01(g + m), clamp01(b + m));
}

/** Resolve `var(--token)` / `--token` against the document's CSS variables. */
function resolveVar(value: string, depth: number): string {
  if (depth > 6 || typeof document === "undefined") return value;
  const match = value.match(/^var\(\s*(--[\w-]+)\s*(?:,\s*(.+))?\)$/);
  if (!match) return value;
  const name = match[1];
  const fallback = match[2]?.trim();
  const raw = getComputedStyle(document.documentElement)
    .getPropertyValue(name)
    .trim();
  if (raw.length > 0) return resolveVar(raw, depth + 1);
  return fallback ? resolveVar(fallback, depth + 1) : value;
}

function convert(input: string): Color {
  let value = input.trim();
  if (value.length === 0) return new Color(0.5, 0.5, 0.5);

  // A bare design token body like "0.58 0.23 27" is an OKLCH triple.
  if (/^[\d.]+%?\s+[\d.]+%?\s+[\d.]+/.test(value) && !value.includes("(")) {
    const parsed = parseOklchArgs(value);
    if (parsed) return oklchColor(parsed.l, parsed.c, parsed.h);
  }

  value = resolveVar(value, 0);

  const fn = value.match(/^([a-z]+)\((.*)\)$/i);
  if (fn) {
    const name = fn[1].toLowerCase();
    const body = fn[2];
    if (name === "oklch") {
      const parsed = parseOklchArgs(body);
      if (parsed) return oklchColor(parsed.l, parsed.c, parsed.h);
    } else if (name === "oklab") {
      const parts = body
        .replace(/\//g, " ")
        .split(/[\s,]+/)
        .filter((part) => part.length > 0);
      if (parts.length >= 3) {
        const l = Number.parseFloat(parts[0]);
        const a = Number.parseFloat(parts[1]);
        const b = Number.parseFloat(parts[2]);
        if (Number.isFinite(l) && Number.isFinite(a) && Number.isFinite(b)) {
          const c = Math.hypot(a, b);
          const h = (Math.atan2(b, a) * 180) / Math.PI;
          return oklchColor(l, c, h);
        }
      }
    } else if (name === "rgb" || name === "rgba") {
      const parsed = parseRgbArgs(body);
      if (parsed) return parsed;
    } else if (name === "hsl" || name === "hsla") {
      const parsed = parseHslArgs(body);
      if (parsed) return parsed;
    }
    // Unknown function (e.g. color(display-p3 …)): let three try, then fall back.
    const fallback = new Color();
    try {
      fallback.setStyle(value);
    } catch {
      return new Color(0.5, 0.5, 0.5);
    }
    return fallback;
  }

  // Hex and named colors are understood by three.js directly.
  const direct = new Color();
  try {
    direct.setStyle(value);
  } catch {
    return new Color(0.5, 0.5, 0.5);
  }
  return direct;
}

/**
 * Convert any CSS color string — `oklch()`, `oklab()`, `hsl()`, `rgb()`,
 * hex, named, a bare OKLCH triple, or `var(--token)` — into a real sRGB
 * `THREE.Color`. Results are cached by input string.
 */
export function cssColor(value: string): Color {
  const cached = colorCache.get(value);
  if (cached) return cached.clone();
  const color = convert(value);
  colorCache.set(value, color.clone());
  return color;
}

/** Same as `cssColor` but returns the shared cached instance (read-only use). */
export function cssColorShared(value: string): Color {
  const cached = colorCache.get(value);
  if (cached) return cached;
  const color = convert(value);
  colorCache.set(value, color);
  return color;
}

export function matte(color: string, roughness = 0.6): MeshStandardMaterial {
  return new MeshStandardMaterial({
    color: cssColor(color),
    roughness,
    metalness: 0.15,
  });
}

export function glow(
  color: string,
  intensity = 1.1,
  opacity = 1,
): MeshStandardMaterial {
  return new MeshStandardMaterial({
    color: cssColor(color),
    emissive: cssColor(color),
    emissiveIntensity: intensity,
    roughness: 0.4,
    metalness: 0.1,
    transparent: opacity < 1,
    opacity,
  });
}

/** Read a DESIGN.md token (`--hero-tank`, `--destructive`, …) as a CSS color. */
export function tokenColor(name: string, fallback: string): string {
  if (typeof document === "undefined") return fallback;
  const raw = getComputedStyle(document.documentElement)
    .getPropertyValue(name)
    .trim();
  return raw.length > 0 ? `oklch(${raw})` : fallback;
}

export const HERO_TOKENS = {
  speedster: { token: "--hero-speedster", fallback: "oklch(0.82 0.22 138)" },
  tank: { token: "--hero-tank", fallback: "oklch(0.58 0.23 27)" },
  blaster: { token: "--hero-blaster", fallback: "oklch(0.78 0.17 72)" },
  tech: { token: "--hero-tech", fallback: "oklch(0.8 0.15 198)" },
  frostbite: {
    token: "--hero-frostbite",
    fallback: "oklch(0.86 0.1 225)",
  },
  shade: { token: "--hero-shade", fallback: "oklch(0.55 0.2 300)" },
} as const;

export const DESTRUCTIVE = "oklch(0.63 0.24 27)";
export const WARNING = "oklch(0.78 0.17 72)";
export const SUCCESS = "oklch(0.82 0.22 138)";
export const CYAN = "oklch(0.8 0.15 198)";
export const MAGENTA = "oklch(0.68 0.25 350)";
export const ARMOR = "oklch(0.2 0.025 268)";
export const ARMOR_DARK = "oklch(0.15 0.02 268)";
export const TANK_GOLD = {
  token: "--hero-tank-gold",
  fallback: "oklch(0.82 0.16 85)",
} as const;

/* ------------------------------------------------------------------------- *
 * Realism upgrade — shared figure kit.
 *
 * The character rigs (heroMesh, heroShowcase, bossMesh) build ~40–55 meshes
 * each. To keep shader compiles and draw-call setup cheap, every primitive is
 * fetched from one geometry cache keyed by its rounded dimensions, and every
 * material from one material cache keyed by `heroId+part+finish`. Cached
 * entries are shared across rigs and are never disposed per-rig; only the
 * per-rig effect materials (ring, flash, aura, storm) are owned and disposed.
 * ------------------------------------------------------------------------- */

const geometryCache = new Map<string, BufferGeometry>();

function key(...parts: Array<number | string>): string {
  return parts
    .map((part) => (typeof part === "number" ? part.toFixed(3) : part))
    .join("|");
}

/** Shared box geometry (cached by size). */
export function boxGeo(w: number, h: number, d: number): BoxGeometry {
  const k = key("box", w, h, d);
  let geo = geometryCache.get(k) as BoxGeometry | undefined;
  if (!geo) {
    geo = new BoxGeometry(w, h, d);
    geometryCache.set(k, geo);
  }
  return geo;
}

/** Shared sphere geometry (cached by radius + segment counts). */
export function sphereGeo(
  r: number,
  widthSeg = 14,
  heightSeg = 10,
): SphereGeometry {
  const k = key("sphere", r, widthSeg, heightSeg);
  let geo = geometryCache.get(k) as SphereGeometry | undefined;
  if (!geo) {
    geo = new SphereGeometry(r, widthSeg, heightSeg);
    geometryCache.set(k, geo);
  }
  return geo;
}

/** Shared capsule geometry (cached by radius + length). */
export function capsuleGeo(
  r: number,
  length: number,
  capSeg = 4,
  radialSeg = 10,
): CapsuleGeometry {
  const k = key("capsule", r, length, capSeg, radialSeg);
  let geo = geometryCache.get(k) as CapsuleGeometry | undefined;
  if (!geo) {
    geo = new CapsuleGeometry(r, length, capSeg, radialSeg);
    geometryCache.set(k, geo);
  }
  return geo;
}

/** Shared cylinder geometry (cached by radii + height + segments). */
export function cylinderGeo(
  rTop: number,
  rBottom: number,
  h: number,
  radialSeg = 12,
  openEnded = false,
): CylinderGeometry {
  const k = key("cyl", rTop, rBottom, h, radialSeg, openEnded ? 1 : 0);
  let geo = geometryCache.get(k) as CylinderGeometry | undefined;
  if (!geo) {
    geo = new CylinderGeometry(rTop, rBottom, h, radialSeg, 1, openEnded);
    geometryCache.set(k, geo);
  }
  return geo;
}

/** Shared cone geometry (cached by radius + height + segments). */
export function coneGeo(r: number, h: number, radialSeg = 6): ConeGeometry {
  const k = key("cone", r, h, radialSeg);
  let geo = geometryCache.get(k) as ConeGeometry | undefined;
  if (!geo) {
    geo = new ConeGeometry(r, h, radialSeg);
    geometryCache.set(k, geo);
  }
  return geo;
}

/** Shared torus geometry (cached by radii + tube segments). */
export function torusGeo(
  r: number,
  tube: number,
  radialSeg = 6,
  tubularSeg = 24,
): TorusGeometry {
  const k = key("torus", r, tube, radialSeg, tubularSeg);
  let geo = geometryCache.get(k) as TorusGeometry | undefined;
  if (!geo) {
    geo = new TorusGeometry(r, tube, radialSeg, tubularSeg);
    geometryCache.set(k, geo);
  }
  return geo;
}

const materialCache = new Map<string, MeshStandardMaterial>();

/**
 * Shared figure material, cached by `heroId+part+finish`. `color` is the
 * resolved CSS color string (always from `tokenColor`/`HERO_TOKENS`), so the
 * cache key includes it to keep two heroes' parts distinct.
 */
export function figureMaterial(
  cacheKey: string,
  color: string,
  finish: "matte" | "metal" | "glow" | "ice",
  glowIntensity = 1,
): MeshStandardMaterial {
  const k = `${cacheKey}|${finish}`;
  const cached = materialCache.get(k);
  if (cached) return cached;
  let material: MeshStandardMaterial;
  if (finish === "glow") {
    material = new MeshStandardMaterial({
      color: cssColor(color),
      emissive: cssColor(color),
      emissiveIntensity: glowIntensity,
      roughness: 0.4,
      metalness: 0,
    });
    material.toneMapped = false;
  } else if (finish === "metal") {
    material = new MeshStandardMaterial({
      color: cssColor(color),
      emissive: cssColor(color),
      emissiveIntensity: 0.12,
      roughness: 0.38,
      metalness: 0.8,
    });
  } else if (finish === "ice") {
    material = new MeshStandardMaterial({
      color: cssColor(color),
      emissive: cssColor(color),
      emissiveIntensity: 0.3,
      roughness: 0.2,
      metalness: 0.1,
    });
  } else {
    material = new MeshStandardMaterial({
      color: cssColor(color),
      roughness: 0.82,
      metalness: 0.04,
    });
  }
  material.userData.shared = true;
  materialCache.set(k, material);
  return material;
}
