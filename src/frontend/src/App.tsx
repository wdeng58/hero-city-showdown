import { Arena } from "@/components/game/Arena";
import { HeroSelect } from "@/components/game/HeroSelect";
import { ResultScreen } from "@/components/game/ResultScreen";
import { getKit } from "@/game/heroes";
import {
  type Progress,
  loadProgress,
  mergeProgress,
  partnerHeroFor,
  recordBestTime,
  saveProgress,
  setHeroPair,
} from "@/game/progress";
import type { HeroId, Screen } from "@/game/types";
import { useGame } from "@/game/useGame";
import { useCallback, useEffect, useRef, useState } from "react";

export default function App() {
  // Load progress exactly once on mount and derive the hero pair from that
  // single snapshot so React state never diverges from storage on reload.
  const [initialProgress] = useState<Progress>(() => loadProgress());
  // A fresh page load always starts on the hero-select screen. Screen state is
  // never persisted or restored from storage, so a reload can never drop the
  // player straight into the arena.
  const [screen, setScreen] = useState<Screen>("select");
  const [progress, setProgress] = useState<Progress>(initialProgress);
  const [selected, setSelected] = useState<HeroId>(
    () => initialProgress.lastHero ?? "speedster",
  );
  const [secondHero, setSecondHero] = useState<HeroId | null>(() => {
    // Honor the saved partner exactly, including when it equals the primary, so
    // the second hero's own skill tree survives a reload. Only fall back to a
    // distinct partner when nothing was saved.
    return (
      initialProgress.secondHero ??
      partnerHeroFor(initialProgress.lastHero ?? "speedster")
    );
  });
  const hero = getKit(selected);
  const runStartRef = useRef<number>(0);
  // Mirror the current screen in a ref so the status callback (invoked from the
  // game loop) can read it without being recreated on every screen change.
  const screenRef = useRef<Screen>(screen);
  screenRef.current = screen;

  const handleStatus = useCallback(
    (status: "playing" | "victory" | "defeated") => {
      if (status === "playing") return;
      // Only a finished run may leave the arena. A fresh page load starts on the
      // hero-select screen, so a stale status callback must never flip the
      // screen before the player has pressed Start Run.
      if (screenRef.current !== "arena" && screenRef.current !== "boss") return;
      const elapsed = (performance.now() - runStartRef.current) / 1000;
      // Reload from storage: the engine saved XP, levels and power-ups mid-run.
      const fresh = loadProgress();
      const next = recordBestTime(fresh, "campaign", elapsed);
      if (next !== fresh) saveProgress(next);
      setProgress(next);
      // A finished run only ever moves to the result screen. It never re-enters
      // the arena; only the explicit start handlers may do that.
      setScreen("result");
    },
    [],
  );

  const {
    canvasRef,
    hud,
    sceneState,
    cameraMode,
    startBoss,
    refreshStats,
    triggerAction,
  } = useGame(hero, secondHero, progress, screen, handleStatus);

  // Keep the run's progress snapshot in sync with the latest saved progress so
  // XP earned mid-run is reflected in the HUD and skill points.
  useEffect(() => {
    if (screen === "arena") runStartRef.current = performance.now();
  }, [screen]);

  const handleSelect = useCallback(
    (id: HeroId) => {
      setSelected(id);
      // Keep the chosen partner exactly as-is, even when it equals the new
      // primary, so the second hero's own skill tree is never silently swapped.
      // Only fall back to a distinct partner when none was picked yet.
      const partner = secondHero ?? partnerHeroFor(id);
      setSecondHero(partner);
      // Merge into the latest stored progress so a stale snapshot can never
      // overwrite skill choices or XP saved since this component mounted.
      const next = mergeProgress(setHeroPair(loadProgress(), id, partner));
      setProgress(next);
    },
    [secondHero],
  );

  const handleSelectSecond = useCallback(
    (id: HeroId) => {
      // Picking a second hero always sets that hero as the partner and shows its
      // own skill tree. The picked partner is persisted exactly as chosen, so
      // the displayed second hero never differs from the one picked and it
      // survives a reload. The in-run partner still differs from the primary
      // (enforced by the engine), so a same-hero pick is refused at pick time
      // rather than silently swapped here.
      if (id === selected) return;
      setSecondHero(id);
      const next = mergeProgress(setHeroPair(loadProgress(), selected, id));
      setProgress(next);
    },
    [selected],
  );

  const handleProgressChange = useCallback(
    (next: Progress) => {
      setProgress(next);
      // Apply the freshly chosen skill to the live run so persisted picks take
      // effect in play without restarting.
      refreshStats();
    },
    [refreshStats],
  );

  const handleStart = useCallback(() => {
    // Keep the chosen second hero even if it matches the primary; only fall
    // back to a distinct partner when none was picked.
    const partner = secondHero ?? partnerHeroFor(selected);
    setSecondHero(partner);
    const next = mergeProgress(setHeroPair(loadProgress(), selected, partner));
    setProgress(next);
    setScreen("arena");
  }, [selected, secondHero]);

  const handleChallenge = useCallback(() => {
    startBoss();
    setScreen("boss");
  }, [startBoss]);

  const handlePlayAgain = useCallback(() => {
    // The run persisted XP and power-ups directly to storage; re-read once so
    // the hero-select skill trees and power-up count reflect the finished run.
    const fresh = loadProgress();
    const primary = fresh.lastHero ?? "speedster";
    setProgress(fresh);
    setSelected(primary);
    // Always return to hero-select with a second hero so its skill tree and the
    // Start Run button are present, even if storage lost the saved partner.
    setSecondHero(fresh.secondHero ?? partnerHeroFor(primary));
    setScreen("select");
  }, []);

  // Whenever the page is shown again (initial load, a reload, a restore from the
  // browser's back/forward cache, or the tab regaining visibility) the app must
  // land on the hero-select screen with the Start Run button present. A live
  // arena from a previous session must never persist across that boundary: only
  // an explicit Start Run press may enter the arena. Saved progress (hero pair,
  // XP, level, chosen skills) is re-read from storage so nothing is lost. On a
  // normal first load this is a no-op because `screen` already starts on
  // "select".
  useEffect(() => {
    const returnToSelect = () => {
      if (screenRef.current === "select") return;
      const fresh = loadProgress();
      const primary = fresh.lastHero ?? "speedster";
      setProgress(fresh);
      setSelected(primary);
      setSecondHero(fresh.secondHero ?? partnerHeroFor(primary));
      setScreen("select");
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") returnToSelect();
    };
    window.addEventListener("pageshow", returnToSelect);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("pageshow", returnToSelect);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  if (screen === "select") {
    return (
      <HeroSelect
        selected={selected}
        secondHero={secondHero}
        progress={progress}
        onSelect={handleSelect}
        onSelectSecond={handleSelectSecond}
        onProgressChange={handleProgressChange}
        onStart={handleStart}
      />
    );
  }

  if (screen === "result") {
    return (
      <ResultScreen
        hud={hud}
        bestTime={progress.bestTimes.campaign}
        onPlayAgain={handlePlayAgain}
      />
    );
  }

  return (
    <Arena
      canvasRef={canvasRef}
      hud={hud}
      sceneState={sceneState}
      cameraMode={cameraMode}
      onChallenge={handleChallenge}
      onAction={triggerAction}
    />
  );
}
