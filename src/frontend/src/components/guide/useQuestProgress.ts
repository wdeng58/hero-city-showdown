import { QUESTS } from "@/components/guide/data";
import { useCallback, useEffect, useState } from "react";

const STORAGE_KEY = "citywatch.completedQuests";

function readStored(): string[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const validIds = new Set(QUESTS.map((quest) => quest.id));
    return parsed.filter(
      (id): id is string => typeof id === "string" && validIds.has(id),
    );
  } catch {
    return [];
  }
}

export function useQuestProgress() {
  const [completed, setCompleted] = useState<string[]>(readStored);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(completed));
    } catch {
      // Storage may be unavailable (private mode); progress stays in memory.
    }
  }, [completed]);

  const toggleQuest = useCallback((questId: string) => {
    setCompleted((current) =>
      current.includes(questId)
        ? current.filter((id) => id !== questId)
        : [...current, questId],
    );
  }, []);

  return { completed, toggleQuest };
}
