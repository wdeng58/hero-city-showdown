# Project Guidance

## User Preferences

- Modern-city comic-book style: dark slate background with neon accents, bold hero cards and a boss health-bar motif.
- Use original character names only (Dr. Dread and original hero archetypes), never Marvel names.
- Keep the dark comic-book look: dark slate background, neon cyan/magenta accents, bold display type and a boss health-bar motif.
- Use original character names only: Speedster, Tank, Blaster, Tech Hero and Dr. Dread.
- No sign-in; the game is open to anyone.
- Keep the game 2D top-down in the browser; movement, basic attack and ultimate controls stay the same.
- The arena playing view should stay as large as possible within the page layout.
- The game is rendered in 3D in the browser (three.js perspective view) with the camera following the hero, set in a modern city with tall skyscrapers, streets and sidewalks.
- Color must be genuinely visible in the rendered 3D game, not just authored in code: verify the color pipeline end to end.
- Tank is red and gold, Speedster is green, Dr. Dread wears a mask and a white robe.
- Keep the game playable without sign-in; the hero-select screen is the first screen.
- Keep the game open to anyone with no sign-in.
- Preserve existing heroes, bosses, controls and the 3D modern-city setting.
- Preserve existing gameplay, heroes, bosses, controls and the 3D modern-city setting.
- Keep the comic-book dark-slate/neon look and the established hero and villain colors.
- No sign-in; progress is saved locally in the browser.
- Keep the comic-book look with dark slate and neon accents and the established hero and villain colors.
- Keep the game open to anyone with progress saved locally in the browser and no sign-in.
- Balance changes should be surgical: adjust only the named enemy's stats and leave all other bosses and minions unchanged.
- Keep the existing comic-book neon city look and all existing HUD copy and test ids when adding gameplay mechanics.
- Keep the existing Hero City Showdown look, copy and gameplay unchanged when fixing bugs.

## Accepted Requirements

[Filled after each deployed build — what the user asked for and the build delivered]

## Verified Commands

- **typecheck**: `pnpm typecheck`
- **fix**: `pnpm fix`
- **build**: `pnpm build`

## Learnings

- SkillTreePanel reads loadProgress() so storage is the source of truth; a stale progress prop must never drive the tree.
- Saved e2e flows that begin with 'Press Start Run' can inherit a running arena from an earlier flow in the shared page session.
- Skill nodes are level-gated: a level 1 hero with 0 skill points cannot choose any node, so flows must not assume a skill can be picked.
- Second-hero skill tree, cage breaking and minion wave fixes live in src/frontend/src/game/engine.ts, progress.ts, useGame.ts, App.tsx and components/game/SkillTreePanel.tsx.
- mergeProgress unions per-hero chosenSkills and maxes xp/level/points so a stale snapshot save cannot clobber engine-saved progress.
- Cage hits route through one hitCage helper guarded by cageBroken/rescued, so melee and projectile paths cannot double-count rescue progress.
- advanceWaveIfCleared is the single guarded wave-advance path shared by updateWaves and ensureWaveProgress, preventing skipped waves.
- createBoss must set waveSpawned=waveTotal or the HUD enemiesRemaining keeps a phantom backlog during boss fights.
- useGame's run reset effect fires when the screen is neither arena nor boss, so a run cannot survive a return to hero select.
- Saved e2e flows that begin with 'Press Start Run' can still diverge when an earlier flow leaves the app in the arena; prefer flows that start from hero select and check HUD text immediately after Start Run.
- Hero City Showdown game logic lives in src/frontend/src/game/engine.ts; the backend stores no game data, so gameplay fixes never touch backend files.
- Cage hits route through one hitCage helper shared by melee and ranged basic attacks; the rescue quest target must equal the number of cages spawned (3) so panel progress and completion agree.
- advanceWaveIfCleared is the single guarded wave-advance path shared by updateWaves and ensureWaveProgress; keep waveSpawned clamped to waveTotal so a stale counter cannot block the advance.
- Local e2e flows that press Start Run after a hero card can fail because the arena is already showing; the hero-select screen must keep the Start Run button until it is pressed.
- Hero City Showdown persists progress in localStorage under 'herocity.progress'; the Motoko canister stores no game data.
- Skill points are derived as (level - 1) minus chosenSkills.length so a spent point is never resurrected on reload.
- Each SkillTreePanel is keyed by heroId so switching the primary or second hero remounts the panel with that hero's own tree.
- The app screen state (select/arena/boss/result) is intentionally not persisted; reloads and visibilitychange return to hero select.
- e2e flows share one browser page, so a same-URL open may not reload the document; reset to hero select on visibilitychange->visible as well as pageshow.
- Character rigs are procedural three.js primitives in src/frontend/src/game/three/heroMesh.ts (shared buildHeroFigure + allocation-free animateHeroRig), heroShowcase.ts (hero-select, reuses the same rig) and bossMesh.ts (Dr. Dread).
- Hero identity colors must always come from CSS tokens via tokenColor()/HERO_TOKENS in materials.ts; never hard-code a hero color.
- Shared geometry/material caches in materials.ts must never be disposed per-rig; dispose only per-rig owned materials, or later rigs receive disposed buffers and the hero-select screen breaks.
- HeroShowcase.tsx must create its WebGL renderer once per mount and swap figures via setHero; recreating per heroId churns the browser's limited WebGL context budget.
- buildHeroFigure applies FIGURE_SCALE to its root, so the showcase must not scale it again.
- AttackAnim durations are owned by engine.ts setAnim calls; animation code may read anim.t/anim.dur but must never write them.
