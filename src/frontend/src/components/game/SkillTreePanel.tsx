import { HERO_ACCENT } from "@/components/guide/accents";
import { HEROES } from "@/components/guide/data";
import {
  type Progress,
  chooseSkill,
  loadProgress,
  mergeProgress,
  xpFloorForLevel,
  xpForLevel,
} from "@/game/progress";
import { type SkillNode, getSkillTree } from "@/game/skillTree";
import type { HeroId } from "@/game/types";
import { cn } from "@/lib/utils";

/**
 * Skill tree panel for the selected hero. Shows the hero's level, XP progress
 * and available skill points, then the two paths (offense and defense) with
 * each node's name, description, required level and state. Choosing an
 * available node spends a skill point, saves progress and marks it "Chosen".
 */
export function SkillTreePanel({
  heroId,
  progress,
  onChange,
  slot = "primary",
}: {
  heroId: HeroId;
  progress: Progress;
  slot?: "primary" | "second";
  onChange: (next: Progress) => void;
}) {
  // Always derive display data from storage so a stale `progress` prop (e.g.
  // engine-saved XP) can never make this hero's tree show another hero's or
  // outdated level/points. The tree itself is keyed off the `heroId` this panel
  // was given, so the second hero always renders its own nodes. The `progress`
  // prop is only the re-render trigger.
  const stored = loadProgress();
  const heroProgress = stored.heroes[heroId] ?? progress.heroes[heroId];
  const tree = getSkillTree(heroId);
  const accent = HERO_ACCENT[heroId];
  const level = heroProgress.level;
  const xpIntoLevel = Math.max(0, heroProgress.xp - xpFloorForLevel(level));
  const xpNext = xpForLevel(level);
  const xpPercent = Math.min(100, (xpIntoLevel / xpNext) * 100);

  const handleChoose = (node: SkillNode) => {
    // Merge from storage so engine-saved XP or the other panel's picks survive,
    // then write and re-read so React state matches storage exactly.
    const fresh = loadProgress();
    const next = chooseSkill(fresh, heroId, node.id);
    if (next === fresh) return;
    const merged = mergeProgress(next);
    onChange(merged);
  };

  return (
    <section
      data-testid={slot === "primary" ? "skill-tree" : "skill-tree-second"}
      data-ocid={
        slot === "primary"
          ? "hero.skill_tree.section"
          : "hero.second_skill_tree.section"
      }
      aria-labelledby={`skill-tree-heading-${slot}`}
      className="hud-panel w-full max-w-4xl rounded-md p-4"
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2
            id={`skill-tree-heading-${slot}`}
            className="font-mono text-[0.65rem] font-semibold uppercase tracking-[0.2em] text-muted-foreground"
          >
            {slot === "primary" ? "Skill Tree" : "Second Hero Skill Tree"}
          </h2>
          <p className="mt-1 font-display text-lg font-bold tracking-tight">
            {HEROES.find((hero) => hero.id === heroId)?.name ?? "Hero"}
          </p>
        </div>
        <div className="text-right">
          <p
            data-testid={`skill-tree-level${slot === "primary" ? "" : "-second"}`}
            className={cn("font-mono text-sm font-bold", accent.text)}
          >
            Level {level}
          </p>
          <p
            data-testid={`skill-tree-xp${slot === "primary" ? "" : "-second"}`}
            className="font-mono text-[0.6rem] text-muted-foreground"
          >
            {xpIntoLevel} / {xpNext} XP
          </p>
          <p
            data-testid={`skill-tree-points${slot === "primary" ? "" : "-second"}`}
            className="font-mono text-[0.6rem] font-semibold uppercase tracking-[0.12em] text-primary"
          >
            Skill points: {heroProgress.skillPoints}
          </p>
        </div>
      </div>

      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
        <div
          className={cn("h-full", accent.stripe)}
          style={{ width: `${xpPercent}%` }}
        />
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <SkillPath
          title="Offense"
          nodes={tree.offense}
          level={level}
          chosen={heroProgress.chosenSkills}
          points={heroProgress.skillPoints}
          onChoose={handleChoose}
        />
        <SkillPath
          title="Defense"
          nodes={tree.defense}
          level={level}
          chosen={heroProgress.chosenSkills}
          points={heroProgress.skillPoints}
          onChoose={handleChoose}
        />
      </div>
    </section>
  );
}

function SkillPath({
  title,
  nodes,
  level,
  chosen,
  points,
  onChoose,
}: {
  title: string;
  nodes: SkillNode[];
  level: number;
  chosen: string[];
  points: number;
  onChoose: (node: SkillNode) => void;
}) {
  return (
    <div>
      <h3 className="mb-2 font-mono text-[0.6rem] font-semibold uppercase tracking-[0.18em] text-accent">
        {title}
      </h3>
      <ul className="space-y-2">
        {nodes.map((node) => {
          const isChosen = chosen.includes(node.id);
          const unlocked = level >= node.levelRequired;
          const canChoose = unlocked && !isChosen && points > 0;
          return (
            <li
              key={node.id}
              data-testid={`skill-node-${node.id}`}
              className={cn(
                "rounded-md border px-3 py-2",
                isChosen
                  ? "border-success/60 bg-success/10"
                  : unlocked
                    ? "border-border bg-card"
                    : "border-border/60 bg-muted/30",
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-foreground">
                    {node.name}
                  </p>
                  <p className="text-[0.65rem] text-muted-foreground">
                    {node.description}
                  </p>
                </div>
                <span
                  className={cn(
                    "shrink-0 font-mono text-[0.55rem] font-semibold uppercase tracking-[0.1em]",
                    isChosen
                      ? "text-success"
                      : unlocked
                        ? "text-primary"
                        : "text-muted-foreground",
                  )}
                >
                  {isChosen
                    ? "Chosen"
                    : unlocked
                      ? "Unlocked"
                      : `Locked — level ${node.levelRequired}`}
                </span>
              </div>
              {!isChosen && (
                <button
                  type="button"
                  data-ocid={`hero.skill_tree.choose_button.${node.id}`}
                  disabled={!canChoose}
                  onClick={() => onChoose(node)}
                  className={cn(
                    "mt-2 min-h-[1.75rem] rounded-sm border px-2.5 font-mono text-[0.55rem] font-semibold uppercase tracking-wide transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    canChoose
                      ? "border-primary/60 bg-primary/15 text-primary hover:bg-primary/25"
                      : "cursor-not-allowed border-border bg-muted/40 text-muted-foreground",
                  )}
                >
                  {unlocked ? "Choose" : `Requires level ${node.levelRequired}`}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
