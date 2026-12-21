# Design Brief

## Direction

Hero City Showdown — a 3D third-person comic-book action game set in a neon skyscraper city block; hero-select, 3D arena HUD, boss fight and result screens share one neon-noir city identity.

## Tone

High-energy modern-city comic book: dark slate city at night, halftone + street-grid textures, neon-inked glass HUD panels and a segmented boss health-bar motif executed with print-guide precision.

## Differentiation

The boss health-bar motif becomes the game's spine — segmented hero/boss bars, notched cooldown chips, clipped corners and per-hero neon identity stripes turn a DOM HUD into a stamped hero dossier floating over a live 3D city.

## Color Palette

| Token       | OKLCH          | Role                               |
| ----------- | -------------- | ---------------------------------- |
| background  | 0.16 0.025 265 | page base / city sky surround      |
| foreground  | 0.96 0.008 265 | primary text                       |
| card        | 0.205 0.03 265 | hero cards, HUD panels             |
| primary     | 0.8 0.15 198   | electric cyan — CTA, tech hero     |
| accent      | 0.68 0.25 350  | hot magenta — highlights, tank     |
| success     | 0.82 0.22 138  | ready cooldowns, quest complete    |
| warning     | 0.78 0.17 72   | charging cooldowns, hazard, blaster|
| destructive | 0.63 0.24 27   | Dr. Dread boss bar, low health     |
| muted       | 0.24 0.028 265 | inset surfaces, stat tracks        |
| border      | 0.32 0.03 265  | card/HUD borders                   |

Hero identity: Speedster lime `0.82 0.22 138`, Tank crimson `0.58 0.23 27` + gold `0.82 0.16 85`, Blaster amber `0.78 0.17 72`, Tech Hero cyan `0.8 0.15 198`, Frostbite ice-blue `0.86 0.1 225`, Shade purple `0.55 0.2 300`. These `--hero-*` tokens are the single source of truth for figure color; the realism upgrade never redefines them.

3D scene atmosphere (three.js reads these via `getComputedStyle`, converts to THREE.Color): sky `--city-sky 0.13 0.03 268`, fog `--city-fog 0.17 0.028 268`, asphalt `--city-asphalt 0.22 0.02 266`, sidewalk `--city-sidewalk 0.34 0.015 264`, lane mark `--city-lane-mark 0.74 0.02 90`, building `--city-building 0.24 0.03 266`, building-dark `--city-building-dark 0.18 0.025 268`, window-cyan `--city-window-cyan 0.82 0.14 198`, window-magenta `--city-window-magenta 0.7 0.22 350`, neon-rim `--city-neon-rim 0.8 0.15 198`, boundary `--city-boundary 0.68 0.25 350`.

## Typography

- Display: Space Grotesk — title, hero names, boss name, victory/defeat, section headings.
- Body: DM Sans — descriptions, ability names, quest copy, buttons.
- Mono: JetBrains Mono — stats, cooldowns, health numerals, wave counters, micro-labels.
- Scale: title `text-4xl md:text-6xl font-bold tracking-tight`, h2 `text-2xl md:text-3xl font-bold`, label `text-[11px] font-semibold uppercase tracking-[0.2em] font-mono text-muted-foreground`, body `text-sm text-muted-foreground`.

## Elevation & Depth

Layered slate surfaces (background → card → muted inset) with `shadow-elevated` on hero cards and HUD panels; in 3D, depth comes from fog + window emissive + neon rim light; halftone dots on title/boss panels; neon borders, never cheap glows.

## Structural Zones

| Zone       | Background                          | Border     | Notes                                                    |
| ---------- | ----------------------------------- | ---------- | -------------------------------------------------------- |
| HeroSelect | `bg-gradient-subtle` + halftone     | `border-b` | title, hero cards grid, controls legend, Start Run       |
| Scene      | full-bleed `scene-root` WebGL canvas| —          | fixed inset-0 behind everything; `scene-vignette` on top |
| HUD        | `hud-overlay` (pointer-events none) | —          | glass panels with `hud-ink`; corners only, center clear  |
| Toast      | `hud-panel` + `clip-corner`         | `border-success` | top-center overlay, `animate-toast-in`             |
| Boss       | full-bleed scene                    | —          | segmented boss bar pinned top-center, phase label        |
| Result     | `bg-gradient-subtle` + halftone     | `border-b` | centered Victory/Defeat card + Play Again                |

## 3D Scene Art Direction

- Grid: 5×5 city block, streets on a 24-unit grid; one wide central avenue (12u) plus cross streets (8u); sidewalks 3u wide, curb raised 0.2u. Play area is the central block ~64×64 units.
- Buildings: box footprints 8–16u, heights 18–60u (3 height tiers, tallest at perimeter so the arena reads as a canyon). Facade = `--city-building`; window strips = emissive planes/grid texture in `--city-window-cyan` and `--city-window-magenta` at ~0.35 emissive intensity. Rooftop antenna/hvac boxes for silhouette variety.
- Materials: `MeshStandardMaterial` roughness 0.85 metalness 0.1 for buildings/asphalt; sidewalk 0.9/0. Lane marks = flat white-ish `--city-lane-mark` planes slightly above asphalt (y=0.02).
- Lighting: hemisphere ambient (sky `--city-sky` → ground `--city-asphalt`, 0.6), one directional key from upper-left (0.8, warm-neutral), and a cyan `--city-neon-rim` point/directional rim from behind-right on the hero. No shadows needed beyond a cheap blob shadow disc under each figure.
- Fog: `FogExp2` density ~0.012 in `--city-fog` so far skyscrapers fade into slate haze; background = `--city-sky`.
- Boundary: the block edge is a glowing magenta (`--city-boundary`) emissive low curb/neon strip + a short barrier row (planters/bollards) — reads as the city block limit, not an invisible wall.

## Camera Design

- `PerspectiveCamera` fov 55, positioned ~14u behind and ~11u above the hero, looking at a point ~2u above hero feet (tilt ~38° down). Distance 16u.
- Follow: lerp position toward target at 0.08/frame (smoothing), lookAt lerps at 0.12; slight forward lead (2u in movement direction) so the arena ahead is visible.
- Readability: hero sits in lower-center third; camera stays inside the building canyon so skyscrapers frame the view; hero has a neon rim light + identity-colored ground ring so it stays readable against tall dark facades. HUD occupies only corners/edges, keeping the center clear.

## 3D Figure Styling (baseline)

- Heroes (primitive low-poly, ~1.8u tall): capsule torso + sphere head + box limbs; per-hero accent on cape/visor/chest emblem using `--hero-*` colors.
- Enemies: squat dark-armor capsules (`--city-building-dark`) with red emissive eyes (`--destructive`); scale 0.8–1.1u.
- Civilians: small neutral capsules in muted tones, no emissive, wander sidewalks.
- Objectives/generators: glowing box pylons with emissive core (`--warning` charging → `--success` destroyed), floating icon billboard.
- Effects: attack = short emissive capsule/cone flash; Q/E = expanding emissive ring or projectile sphere in hero accent; ultimate = large ground shockwave ring + screen-space HUD flash. All emissive, no post-processing required.

## Realism Upgrade — Character Rig Spec

**Invariant:** all figures are authored in the existing ~1.8u unit scale so `FIGURE_SCALE = 0.5` and every camera constant stay valid. Only `heroMesh.ts`, `heroShowcase.ts`, `bossMesh.ts`, `materials.ts` change.

### 1. Target body proportions (humanoid hero)

Authored height H = 1.80u (unchanged). Adopt a **7.5-head canon** (was ~4.5-head blocky):

| Landmark            | Height (u) | Fraction of H | Notes                                    |
| ------------------- | ---------- | ------------- | ---------------------------------------- |
| Crown               | 1.80       | 1.00          | top of head                              |
| Chin                | 1.56       | 0.867         | head height = 0.24u (1 head unit)        |
| Shoulder (acromion) | 1.48       | 0.822         | neck 0.08u                               |
| Chest / sternum     | 1.34       | 0.744         | pectoral mass                            |
| Waist (navel)       | 1.10       | 0.611         | narrowest torso band                     |
| Hip / pelvis pivot  | 0.96       | 0.533         | hip joint origin                         |
| Knee                | 0.52       | 0.289         | mid-joint                                |
| Ankle               | 0.09       | 0.050         | foot sole at 0                           |

- **Widths (hero, slim baseline):** shoulder span 0.46u, hip span 0.30u, chest depth 0.22u, head width 0.18u, head depth 0.20u. Shoulder:hip ratio ≈ 1.53 reads athletic; Tank widens to shoulder 0.60u / hip 0.34u (ratio 1.76, heavy), Speedster narrows to 0.42u / 0.28u (1.5, wiry).
- **Limb segments:** upper arm 0.30u, forearm 0.26u, hand 0.10u; thigh 0.44u, shin 0.43u, foot length 0.24u. Total arm reach ≈ 0.66u from shoulder pivot; fingertips land near mid-thigh (natural).
- **Joint pivots (local offsets from figure root):** shoulder ±0.20u x, 1.46u y; elbow ±0.20u x, 1.16u y; wrist ±0.20u x, 0.90u y; hip ±0.10u x, 0.96u y; knee ±0.10u x, 0.52u y; ankle ±0.10u x, 0.09u y. Build limbs as **nested groups** (shoulderGroup→elbowGroup→wristGroup) so articulation rotates about real joints, not the mesh center.
- **Silhouette:** taper torso (wide shoulders → narrow waist → hip flare) with a tapered capsule or two stacked cylinders (chest 0.22→waist 0.16→hip 0.20 radius); neck cylinder; separate upper/lower arm and thigh/shin capsules. This alone removes the "blocky" read.

### 2. Face detail plan (readable at ~16u camera distance)

Head = sphere (r 0.11u) squashed to 0.20u depth. Add these primitives on the face front (+Z), all small, high-contrast, low-poly:

- **Brow ridge:** thin box (0.16 × 0.03 × 0.04u) angled slightly, casts a shadow line over eyes → reads as a stern brow.
- **Eyes:** two inset emissive discs/spheres (r 0.022u) in identity-adjacent glow; recessed 0.01u under brow. Glow is what reads at distance — matte sockets + glowing pupils.
- **Nose:** narrow wedge (cone or 3-sided prism) 0.05u long, protruding 0.03u; catches key light for a highlight.
- **Jaw/chin:** a chamfered box or half-capsule 0.14u wide under the sphere, giving a defined jawline vs the round blob.
- **Mouth:** a thin dark box slot (0.06 × 0.012u) or a subtle frown line; no teeth at this scale.
- **Cheekbones:** optional two small flattened spheres for structure on Tank/Dread only.

Readability rule: facial features live within the top 0.24u of the figure; keep contrast via emissive eyes vs matte face. At 16u the face is ~14px tall — **eyes and brow carry identity; nose/jaw carry the realism read.** Do not over-detail beyond ~8 face meshes.

### 3. Costume detail per hero (identity color = `--hero-*`)

All accent pieces sample `tokenColor('--hero-*')`; never hardcode. Layered over the base body as separate meshes.

- **Speedster** (`--hero-speedster` lime): slim matte suit (base body tinted dark, lime panels on chest/shins); **trailing scarf** (2–3 thin tapered boxes) as secondary-motion element at neck; slim belt (torus) lime; low-profile boots with lime sole stripe; goggles = small emissive lime lens discs over eyes; lightning insignia = thin lime emissive bolt (extruded box) on chest.
- **Tank** (`--hero-tank` crimson + `--hero-tank-gold`): broad chest plate (box, crimson) with **gold** trim edge (thin gold box frame); oversized shoulder pads (half-spheres, crimson with gold rim); heavy gauntlets (box forearms, gold knuckle band); wide utility belt (torus, gold buckle); thick boots; chest shield insignia in gold.
- **Blaster** (`--hero-blaster` amber): armored torso with amber chest emitter (emissive disc); **gauntlet cannons** = box forearms with amber emissive muzzle ring (torus) at wrist; visor band (curved box, emissive amber) across eyes; shoulder pauldrons amber; belt pouches (small boxes); amber boot cuffs.
- **Tech Hero** (`--hero-tech` cyan): sleek suit with **emissive cyan circuit lines** (thin glowing boxes/planes tracing chest and limbs); visor (emissive cyan band); **floating drone cube** (small box, cyan emissive core) hovering at shoulder, animated bob; tech backpack (box, cyan trim); wrist console (small emissive box).
- **Frostbite** (`--hero-frostbite` ice-blue): sleek suit; **crystalline shoulder shards** (2–3 low-poly cones/octahedra, ice-blue, semi-glossy) rising from shoulders; frost trim lines (thin light-blue boxes on limbs); hood or high collar (cone ring); ice-blue emissive chest core; crystalline gauntlet shards.
- **Shade** (`--hero-shade` purple): **hooded cloak** (cone/half-capsule hood + cape plane/tapered boxes) in deep purple with shadow trim; face in shadow (dark visor, faint purple emissive eyes); layered robe panels (overlapping tapered boxes); sash belt (torus, purple); gloves and boots with purple trim; subtle purple emissive emblem.

### 4. Dr. Dread (villain, ~3u tall — keep 3u authored height)

- **White robe:** tapered cone/cylinder torso with **layered cloth folds** (2–3 overlapping cone segments at the hem) in matte off-white; high collar.
- **Metal mask:** angular faceted head (low-poly icosahedron or chamfered box) in gunmetal metalness; **glowing red eyes** (emissive `--destructive` discs) recessed; jaw grille (thin dark boxes).
- **Red emissive core:** chest reactor (emissive sphere/ring, `--destructive`) pulsing; intensity scales per phase (existing behavior).
- **Cape:** dark cape (tapered planes/boxes) with secondary sway; **armored gauntlets** (metal boxes) and belt.
- **Phase-2 shield:** keep existing emissive shield shell; **Phase-3 spikes:** keep existing spikes, now faceted metal + red emissive tips.
- Silhouette must read taller and broader than heroes: shoulder span 0.9u, robe hem 0.7u radius.

### 5. Material plan (matte vs glow, color pipeline intact)

- **Color pipeline:** every colored part still resolves through `tokenColor()` / `HERO_TOKENS` / `cssColor()` → `THREE.Color`. No new hardcoded hex; new accent meshes reuse the same token lookups. Emissive parts set `material.emissive = tokenColor(...)` with `emissiveIntensity` 0.6–1.2.
- **Matte cloth/suit:** `MeshStandardMaterial` roughness 0.75–0.9, metalness 0.0–0.05. Base body, robes, capes, scarves.
- **Metal armor (Tank gold, Dread mask, gauntlets):** roughness 0.3–0.45, metalness 0.7–0.85.
- **Glow accents (eyes, cores, visors, circuit lines, emblems):** emissive token color, roughness 0.4, metalness 0.0, `emissiveIntensity` 0.8–1.2; optionally `toneMapped = false` for crisp neon.
- **Ice crystal (Frostbite):** roughness 0.2, metalness 0.1, slight emissive ice-blue at 0.3.
- **Shared material cache:** build a small `Map<key, Material>` keyed by `heroId+part+finish` in `materials.ts` so identical parts share one material instance (fewer shader compiles, easy disposal).

### 6. Animation plan (smoother, more natural — engine.ts timing UNCHANGED)

Gameplay timing is fixed: basic 0.22s, ability 0.45s, ultimate 0.8s, walk `sin(time*12)`. Improve the *shape* of motion, not its duration.

- **Idle:** gentle breathing — chest scale/torso y-bob `sin(t*1.6)*0.008u`; subtle weight shift (hip sway `sin(t*0.8)*0.01u`); arms relaxed with slight elbow bend (5–8°); head micro-turn. Secondary: cape/scarf drift `sin(t*1.2)`.
- **Walk:** keep `sin(time*12)` cadence but drive **multi-joint**: hip swing ±18°, knee bend on the back-swing (kneeGroup rotation lags thigh by ~90° phase), opposite arm swing ±22° with elbow follow-through, torso counter-rotate ±5°, vertical bob at 2× stride frequency. Foot plants via ankle counter-rotation. This converts a stiff pendulum into an articulated gait.
- **Run (fast movement):** same cadence, larger amplitudes (hip ±30°, knee deeper), forward torso lean 10°, arms pump higher; more vertical bob.
- **Attack — basic (0.22s):** anticipation (wind-up ~25% of duration, arm cocks back) → strike (~40%, fast in) → follow-through/recovery (~35%, overshoot then settle). Use eased curves: `easeOutQuad` for the strike, `easeInOutCubic` for wind-up. Rotate shoulder→elbow→wrist in sequence (whip). Keep the `sin(progress*PI)` envelope as the master but remap with easing.
- **Attack — ability (0.45s):** two-handed/body-driven; add hip rotation and a step-in; hold the power pose mid-cast; secondary glow pulse on the emitting part.
- **Attack — ultimate (0.8s):** big anticipation crouch → explosive extension → long settle; whole-body arc, cape flare, ground-ring emissive ramp. Ease: `easeInOutCubic` up, `easeOutBack`-ish overshoot on release.
- **Dodge:** keep body lean; add a quick squash-stretch (scale y 0.92 on crouch, 1.04 on exit) and trailing scarf/cape lag for weight.
- **Hit reaction:** brief recoil — torso rotate back 8–12° + head snap, decaying `easeOutElastic` over ~0.15s; flash material emissive red then fade.
- **State smoothing:** lerp between animation states (idle↔walk↔attack) with a 0.08–0.12s blend factor on joint rotations so transitions never pop; clamp attack blend to not exceed its own duration.
- **Secondary motion everywhere:** capes, scarves, shoulder pads, drone cube get a damped follow (spring toward parent transform with slight lag) — the single biggest "smoothness" win.

### 7. Performance & lifecycle

- **Mesh budget:** ≤ ~40 meshes per hero (body ~10, face ~8, costume ~18, accents ~4), ≤ ~55 for Dr. Dread. Showcase rig mirrors the same counts.
- **Reuse:** share geometries (one unit capsule/box/sphere per size class) and materials (cache map) across heroes; clone only transforms.
- **Disposal on hero switch:** `detachHero` must traverse the group, dispose geometries/materials created for that hero (skip shared cache entries until teardown) and remove from scene; showcase swap does the same. No leaks across hero-select → arena → hero-select.
- **No per-frame allocation:** reuse scratch `Vector3`/`Quaternion`; precompute joint groups once at build time.
- **LOD:** face detail only needs full fidelity in showcase/close camera; in-arena can keep it (cheap primitives) — no extra LOD system required.

### 8. Must NOT change

- Hero names (`Speedster`, `Tank`, `Blaster`, `Tech Hero`, `Frostbite`, `Shade`) and `Dr. Dread`.
- All HUD strings and `data-testid`s (e2e-asserted).
- `--hero-*` identity colors and the `--city-*` atmosphere tokens.
- Gameplay tuning in `engine.ts`: attack durations (0.22/0.45/0.8s), walk cadence `sin(time*12)`, speeds, damage, cooldowns, `FIGURE_SCALE = 0.5`, camera framing constants, authored height ~1.8u (heroes) / ~3u (Dread).
- The color pipeline: all figure color still flows through `tokenColor()`/`cssColor()`.

## HUD Overlay Layout (over 3D canvas)

- Top-left: hero name + segmented Health bar (`hud-panel clip-corner`).
- Top-center: `Wave n of 3` + `Enemies remaining`; boss bar slots here when active.
- Top-right: `Side Quests` panel (`hud-panel`).
- Bottom-center: three notched ability chips Q / E / Ultimate with % (`hud-panel`, ready=`success`, charging=`warning`, ultimate `animate-ult-charge`).
- Toasts: top-center below wave info (`animate-toast-in`).
- All HUD in `hud-overlay` (pointer-events none except panels); center of screen stays clear for gameplay.

## Spacing & Rhythm

Hero-select `max-w-6xl mx-auto px-4 py-10` with cards `grid gap-5 sm:grid-cols-2 lg:grid-cols-4`; scene is full-bleed `fixed inset-0`; HUD panels `p-3`–`p-4` with `gap-3` anchored to viewport corners via `absolute top-4 left-4` etc.; micro-labels `mb-1`.

## Component Patterns

- Buttons: "Start Run" / "Play Again" — `rounded-md bg-gradient-primary text-primary-foreground font-display font-bold uppercase tracking-wide px-8 py-3 clip-corner`, hover `brightness-110`; secondary `border border-border bg-card`.
- Hero cards: `rounded-lg clip-corner bg-card border border-border shadow-hero-card`, top 4px identity stripe, hover `-translate-y-1 border-primary/60`; selected `ring-2 ring-primary`.
- Stat bars: 4 rows (Power/Speed/Durability/Tech) — `bg-muted` track height 6px, identity-color fill, numeric mono right.
- Ability chips (HUD): square `rounded-md hud-panel`, label `Ability 1`/`Ability 2`/`Ultimate`, percentage mono; ready `text-success border-success/50`, charging `text-warning`.
- Boss bar: full-width segmented track `bg-boss-track bar-segmented`, fill `bg-gradient-boss`, name + % overlay, `animate-pulse-bar` on phase change.
- Side-quest panel: `hud-panel rounded-md p-4`, rows quest name + `X / Y` mono, complete `text-success`.

## Motion

- Entrance: hero cards `animate-fade-up` staggered 60ms; HUD panels `animate-hud-settle`; result card `animate-toast-in`.
- Hover: cards lift `-translate-y-1` + border brightens, 0.3s smooth.
- Decorative: boss bar `animate-pulse-bar`; ultimate chip `animate-ult-charge`; damage `animate-hp-flash`; toasts `animate-toast-in`; 3D camera follow lerp + effects emissive pulses.

## Screen Copy (frontend must render exactly)

- **Hero select**: H1 `Hero City Showdown`; subtitle `Pick your hero. Save New Metropolis.`; cards `Speedster`/`Duelist`, `Tank`/`Vanguard`, `Blaster`/`Artillery`, `Tech Hero`/`Support`; stat labels `Power`, `Speed`, `Durability`, `Tech`; labels `Basic Attack`, `Ability 1`, `Ability 2`, `Ultimate`; cooldown `Cooldown: Xs`; button `Start Run`; legend heading `Controls` — `Move WASD`, `Attack J or click`, `Ability 1 K`, `Ability 2 L`, `Ultimate Space`.
- **Arena HUD**: hero name; `Health 100 / 100`; `Wave 1 of 3`; `Enemies remaining`; chips `Ability 1`, `Ability 2`, `Ultimate` with `%`; panel heading `Side Quests` with rows `Stop the bank heist`, `Destroy the drones`, `Rescue the civilians` and progress `X / Y`.
- **Toast**: `Side quest complete: Stop the bank heist`; `Power-up earned: Damage Boost`.
- **Boss**: name `Dr. Dread` + `%`; `Phase 1 — Overcharge`, `Phase 2 — Siege Mode`, `Phase 3 — Last Stand`; phase 2 counter `Generators destroyed` `X / 3`.
- **Result**: `Victory` or `Defeated`; button `Play Again`.

## Constraints

- Original names only: Dr. Dread + Speedster/Tank/Blaster/Tech Hero/Frostbite/Shade — no Marvel names.
- Open access, no sign-in; progress saved in browser localStorage.
- 3D rendering client-side (imperative three.js, not r3f); primitives only, no external models/GLTF.
- Token-only color usage in DOM; three.js reads CSS vars via getComputedStyle → THREE.Color (literal values allowed only inside WebGL).
- Keyboard + click controls; readable on laptop; HUD keeps arena view large.
- Realism work confined to heroMesh.ts, heroShowcase.ts, bossMesh.ts, materials.ts; engine.ts timing untouched.

## Signature Detail

Segmented, notched health/boss bars reused as hero stat bars and cooldown chips — the HUD reads like a neon-stamped villain dossier floating over a fog-lit skyscraper canyon; the upgraded figures answer it with articulated 7.5-head rigs whose emissive eyes and identity-color accents carry each hero's soul at a glance.
