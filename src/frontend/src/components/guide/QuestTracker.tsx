import { MicroLabel } from "@/components/guide/accents";
import { QUESTS } from "@/components/guide/data";
import { cn } from "@/lib/utils";
import { Check, Sparkles } from "lucide-react";

interface QuestTrackerProps {
  completed: string[];
  onToggle: (questId: string) => void;
}

export function QuestTracker({ completed, onToggle }: QuestTrackerProps) {
  const completedSet = new Set(completed);
  const earned = QUESTS.filter((quest) => completedSet.has(quest.id));

  return (
    <section
      id="quests"
      aria-labelledby="quests-heading"
      className="scroll-mt-20 border-b border-border bg-muted/30 py-20 md:py-28"
    >
      <div className="mx-auto max-w-6xl px-6">
        <div className="mb-10 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <MicroLabel className="text-primary">Field Log</MicroLabel>
            <h2
              id="quests-heading"
              className="mt-3 font-display text-3xl font-bold tracking-tight md:text-5xl"
            >
              Side Quests
            </h2>
            <p className="mt-4 text-base text-muted-foreground">
              Clear every side quest to earn power-ups and unlock the final
              confrontation.
            </p>
          </div>
          <div
            data-ocid="quests.progress"
            className="flex items-center gap-3 rounded-full border border-border bg-card px-4 py-2"
          >
            <span className="font-mono text-sm font-semibold text-foreground">
              {completed.length} of {QUESTS.length} complete
            </span>
            <span className="h-2 w-24 overflow-hidden rounded-full bg-muted">
              <span
                className="block h-full rounded-full bg-success transition-smooth"
                style={{
                  width: `${(completed.length / QUESTS.length) * 100}%`,
                }}
              />
            </span>
          </div>
        </div>

        <div className="overflow-hidden rounded-lg border border-border bg-card shadow-elevated">
          <div className="hidden grid-cols-[1.1fr_2fr_1.2fr_auto] gap-4 border-b border-border bg-muted/50 px-6 py-3 md:grid">
            <MicroLabel>Location</MicroLabel>
            <MicroLabel>Objective</MicroLabel>
            <MicroLabel>Reward</MicroLabel>
            <span className="w-32" />
          </div>

          <ul className="divide-y divide-border">
            {QUESTS.map((quest, index) => {
              const isComplete = completedSet.has(quest.id);
              return (
                <li
                  key={quest.id}
                  data-ocid={`quests.item.${index + 1}`}
                  className={cn(
                    "grid grid-cols-1 gap-3 px-6 py-4 transition-smooth md:grid-cols-[1.1fr_2fr_1.2fr_auto] md:items-center md:gap-4",
                    isComplete && "bg-success/5",
                  )}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={cn(
                        "h-6 w-1 rounded-full",
                        isComplete ? "bg-success" : "bg-primary",
                      )}
                    />
                    <span className="font-display text-base font-semibold">
                      {quest.location}
                    </span>
                  </div>
                  <p
                    className={cn(
                      "text-sm text-muted-foreground",
                      isComplete && "line-through decoration-success/60",
                    )}
                  >
                    {quest.objective}
                  </p>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full border border-success/40 bg-success/15 px-2.5 py-0.5 font-mono text-[0.6rem] font-semibold uppercase tracking-[0.12em] text-success">
                      {quest.reward}
                    </span>
                  </div>
                  <button
                    type="button"
                    data-ocid={`quests.complete_button.${index + 1}`}
                    onClick={() => onToggle(quest.id)}
                    aria-pressed={isComplete}
                    className={cn(
                      "inline-flex h-9 w-32 items-center justify-center gap-1.5 rounded-full border px-3 font-mono text-[0.65rem] font-semibold uppercase tracking-[0.12em] transition-smooth focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
                      isComplete
                        ? "border-success/40 bg-success/15 text-success"
                        : "border-primary/40 text-primary hover:bg-primary hover:text-primary-foreground",
                    )}
                  >
                    {isComplete ? (
                      <>
                        <Check className="size-3.5" aria-hidden="true" />
                        Completed
                      </>
                    ) : (
                      "Mark complete"
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        <div
          data-ocid="quests.earned_strip"
          className="mt-6 rounded-lg border border-border bg-card p-5"
        >
          <div className="flex items-center gap-2">
            <Sparkles className="size-4 text-success" aria-hidden="true" />
            <MicroLabel className="text-success">Earned Power-Ups</MicroLabel>
          </div>
          {earned.length === 0 ? (
            <p
              data-ocid="quests.earned_empty_state"
              className="mt-3 text-sm text-muted-foreground"
            >
              No power-ups earned yet. Mark a side quest complete to collect its
              reward.
            </p>
          ) : (
            <ul className="mt-3 flex flex-wrap gap-2">
              {earned.map((quest) => (
                <li
                  key={quest.id}
                  data-ocid={`quests.earned.${quest.id}`}
                  className="inline-flex items-center gap-1.5 rounded-full border border-success/40 bg-success/15 px-3 py-1 font-mono text-[0.65rem] font-semibold uppercase tracking-[0.12em] text-success"
                >
                  <Check className="size-3" aria-hidden="true" />
                  {quest.reward}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
