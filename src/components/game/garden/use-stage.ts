"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { outfitOf } from "@/lib/wardrobe/outfit";
import type { WornItem } from "@/lib/wardrobe/types";
import type { GardenView } from "@/lib/garden/predict";
import { placeLabels, type LabelNodes } from "./labels";
import type { LandmarkId } from "./world/landmarks";
import type { GardenStage, StageEvents } from "./world/stage";

const SEEN_KEY = "garden-seen";
const QUICK_REVEAL_S = 1.6;
const OVERVIEW_S = 1.3;
const VISIT_S = 1.8;

interface StageInput extends Omit<StageEvents, "onFrame"> {
  view: GardenView | null;
  clockOffset: number;
  isSowing: boolean;
  /** Which of the seven pilots this player is. */
  pilot: string;
  /** The gear that pilot has equipped. */
  worn: readonly WornItem[];
}

/** Loads the 3D garden after the page is up, and keeps it in step with the save. */
export function useStage(input: StageInput) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const latest = useRef(input);
  const [stage, setStage] = useState<GardenStage | null>(null);
  const [isReady, setIsReady] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);
  const [labels] = useState<LabelNodes>(() => new Map());
  const { view, clockOffset, isSowing } = input;
  const isLoaded = view !== null;

  useEffect(() => { latest.current = input; });

  useEffect(() => {
    const node = canvas.current;
    if (!node || !isLoaded) return;
    let isCurrent = true;
    let made: GardenStage | null = null;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const call = <K extends keyof Omit<StageEvents, "onFrame">>(name: K) =>
      ((...args: unknown[]) => (latest.current[name] as (...a: unknown[]) => void)(...args)) as StageEvents[K];

    import("./world/stage").then(({ GardenStage: Stage }) => {
      const { view: current, clockOffset: offset, pilot, worn } = latest.current;
      if (!isCurrent || !current) return;
      made = new Stage(node, {
        onBed: call("onBed"), onSweepPick: call("onSweepPick"), onSweepSow: call("onSweepSow"), onLandmark: call("onLandmark"),
        onNextDome: call("onNextDome"), onYard: call("onYard"), onNothing: call("onNothing"), onLanded: call("onLanded"),
        onPlanted: call("onPlanted"), onRipe: call("onRipe"),
        onFrame: (world) => placeLabels(world, labels),
      }, { calm, pilot, outfit: outfitOf(worn) });
      made.sync(current.state, offset);
      const isFirst = window.localStorage.getItem(SEEN_KEY) === null;
      window.localStorage.setItem(SEEN_KEY, "1");
      made.world.reveal(isFirst ? undefined : QUICK_REVEAL_S);
      made.start();
      if (process.env.NODE_ENV !== "production" || window.location.hostname === "localhost") Object.assign(window, { garden: made });
      setStage(made);
      // One frame behind the picture first, then lift it away.
      requestAnimationFrame(() => requestAnimationFrame(() => { if (isCurrent) setIsReady(true); }));
    }).catch((error: unknown) => {
      console.error("[garden] 3D is not available, showing the list", error);
      if (isCurrent) setHasFailed(true);
    });
    return () => {
      isCurrent = false;
      made?.dispose();
      setStage(null);
      setIsReady(false);
    };
  }, [isLoaded, labels]);

  useEffect(() => { if (stage && view) stage.sync(view.state, clockOffset); }, [stage, view, clockOffset]);
  useEffect(() => { if (stage) stage.isSowing = isSowing; }, [stage, isSowing]);

  const setInviting = useCallback((ids: readonly string[]) => {
    if (!stage) return;
    stage.world.beds.inviting = new Set(ids);
    stage.wake(200);
  }, [stage]);

  const overview = useCallback(() => {
    if (!stage) return;
    stage.world.overview(OVERVIEW_S);
    stage.wake();
  }, [stage]);

  const findPilot = useCallback(() => {
    if (!stage) return;
    stage.world.findPilot(OVERVIEW_S);
    stage.wake();
  }, [stage]);

  const visit = useCallback((id: LandmarkId) => {
    if (!stage) return;
    stage.world.visit(id, VISIT_S);
    stage.wake();
  }, [stage]);

  return { canvas, stage, isReady, hasFailed, labels, pictures: stage?.pictures ?? {}, setInviting, overview, visit, findPilot };
}
