"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PROPERTIES } from "@/lib/hydroponics/config";
import { cropDisplayName } from "@/lib/hydroponics/display";
import { inventoryTotal } from "@/lib/hydroponics/engine";
import type { HydroponicsAction } from "@/lib/hydroponics/server-actions";
import { isRipe } from "@/lib/garden/growth";
import { GUIDE_TEXT, guideStep } from "@/lib/garden/guide";
import { foundEntries, type JournalEntry } from "@/lib/garden/journal";
import { nextDome } from "@/lib/garden/layout";
import { findPlot, harvestProblem, plantProblem } from "@/lib/garden/predict";
import { BedBubble } from "./bed-bubble";
import { GardenSheets, type Panel } from "./garden-sheets";
import { Hud } from "./hud";
import { AwayNote, Discovery, Hint, Poster, Refusal, SeedInHand } from "./notes";
import { SeedTray } from "./seed-tray";
import { play } from "./sounds";
import { useGarden } from "./use-garden";
import type { WornItem } from "@/lib/wardrobe/types";
import { useStage } from "./use-stage";
import { WorldLabels } from "./world-labels";
import { DecorPreview } from "./decor-preview";

const SECOND_MS = 1000;
const SOUND_KEY = "garden-sound";
const FIRST_BED = "p1_1";

export function GardenGame({ pilot, worn, isDecorPreview }: { pilot: string; worn: readonly WornItem[]; isDecorPreview: boolean }) {
  const garden = useGarden();
  const { view, act, refuse, clockOffset, peek } = garden;
  const [panel, setPanel] = useState<Panel | null>(null);
  const [trayFor, setTrayFor] = useState<string | null>(null);
  const [seed, setSeed] = useState<string | null>(null);
  const [lookingAt, setLookingAt] = useState<string | null>(null);
  const [hasSound, setHasSound] = useState(false);
  const [flying, setFlying] = useState(0);
  const [found, setFound] = useState<JournalEntry | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const sound = useRef(false);
  const known = useRef<Set<string> | null>(null);

  const chime = useCallback((tune: Parameters<typeof play>[0]) => { if (sound.current) play(tune); }, []);
  const clock = useCallback(() => Date.now() + clockOffset, [clockOffset]);

  useEffect(() => {
    const id = setInterval(() => setNow(clock()), SECOND_MS);
    return () => clearInterval(id);
  }, [clock]);

  useEffect(() => {
    const isOn = window.localStorage.getItem(SOUND_KEY) === "on";
    sound.current = isOn;
    queueMicrotask(() => setHasSound(isOn));
  }, []);

  const toggleSound = () => {
    sound.current = !hasSound;
    setHasSound(!hasSound);
    window.localStorage.setItem(SOUND_KEY, hasSound ? "off" : "on");
    chime("land");
  };

  const say = useCallback((text: string) => { refuse(text); chime("refuse"); }, [chime, refuse]);

  const plant = useCallback((plotId: string, cropId: string) => {
    const latest = peek();
    if (!latest || findPlot(latest.state, plotId)?.cropId) return;
    const problem = plantProblem(latest, plotId, cropId);
    if (problem) { say(problem); return; }
    act({ action: "plant", plotId, cropId });
  }, [act, peek, say]);

  const pick = useCallback((plotId: string) => {
    const latest = peek();
    const plot = latest && findPlot(latest.state, plotId);
    if (!latest || !plot?.cropId) return;
    const problem = harvestProblem(latest, plotId, clock());
    if (problem) { say(problem); return; }
    setFlying((n) => n + plot.yieldAmount);
    chime("pick");
    act({ action: "harvest", plotId });
  }, [act, chime, clock, peek, say]);

  const tapBed = useCallback((plotId: string) => {
    const latest = peek();
    const plot = latest && findPlot(latest.state, plotId);
    if (!plot) return;
    setLookingAt(null);
    if (!plot.cropId) {
      if (seed) { plant(plotId, seed); return; }
      setPanel(null);
      setTrayFor(plotId);
    } else if (isRipe(plot, clock())) pick(plotId);
    else { setTrayFor(null); setLookingAt((was) => (was === plotId ? null : plotId)); }
  }, [clock, peek, pick, plant, seed]);

  const open = useCallback((next: Panel) => { setTrayFor(null); setLookingAt(null); setPanel(next); }, []);
  const clear = useCallback(() => { setTrayFor(null); setLookingAt(null); setPanel(null); }, []);
  const close = useCallback(() => setPanel(null), []);

  const { canvas, ...stage } = useStage({
    view, clockOffset, pilot, worn,
    isSowing: seed !== null,
    onBed: tapBed,
    onSweepPick: pick,
    onSweepSow: (plotId) => { if (seed) plant(plotId, seed); },
    onLandmark: (id, propertyId) => open(id === "tools" ? { kind: "tools", propertyId } : { kind: id === "store" ? "market" : id }),
    onNextDome: () => open({ kind: "next" }),
    onYard: () => open({ kind: "yard" }),
    onNothing: clear,
    onLanded: () => { setFlying(0); chime("land"); },
    onPlanted: () => chime("plant"),
    onRipe: () => { setNow(clock()); chime("ripe"); },
  });

  // New notebook pages open from the save, so compare it with what was there before.
  useEffect(() => {
    if (!view) return;
    const entries = foundEntries(view.state);
    const fresh = known.current && entries.find((e) => !known.current?.has(e.id));
    known.current = new Set(entries.map((e) => e.id));
    if (fresh) queueMicrotask(() => setFound(fresh));
  }, [view]);

  const guide = view ? guideStep(view.state, now) : null;
  const setInviting = stage.setInviting;
  const inviting = useMemo(() => {
    if (trayFor) return [trayFor];
    if (!view) return [];
    if (guide === "plant") return [FIRST_BED];
    return seed ? view.state.properties.flatMap((p) => p.plots).filter((p) => !p.cropId).map((p) => p.id) : [];
  }, [guide, seed, trayFor, view]);
  useEffect(() => setInviting(inviting), [inviting, setInviting, stage.isReady]);

  // The shuttle stands outside the dome, so bring it into view when it is time to use it.
  const visit = stage.visit;
  useEffect(() => { if (guide === "sell") visit("market"); }, [guide, visit]);

  const sheetAct = useCallback((action: HydroponicsAction) => {
    if (action.action === "sell") chime("sell");
    act(action);
  }, [act, chime]);

  if (garden.loadError) {
    return <main className="grid min-h-dvh place-items-center bg-[#06141c] p-6 text-center text-[#f6f1e2]"><p role="alert">{garden.loadError}</p></main>;
  }

  const trayPlot = view && trayFor ? findPlot(view.state, trayFor) : undefined;
  const lookPlot = view && lookingAt ? findPlot(view.state, lookingAt) : undefined;
  const next = view ? nextDome(view.state.properties.map((p) => p.id)) : null;
  const shown: Panel | null = panel ?? (stage.hasFailed && !trayPlot ? { kind: "beds" } : null);
  const hasEmptyBed = view?.state.properties.some((p) => p.plots.some((plot) => !plot.cropId)) ?? false;
  const isBusy = shown !== null || trayPlot !== undefined;

  return (
    <main tabIndex={-1} className="garden-root relative outline-none h-dvh w-full select-none overflow-hidden bg-[#06141c] text-[#f6f1e2] [container-type:size]">
      <h1 className="sr-only">Your garden</h1>
      <canvas ref={canvas} aria-hidden="true" className="absolute inset-0 h-full w-full touch-none outline-none" />
      <Poster isGone={stage.isReady} />
      {view && (
        <>
          <Hud
            state={view.state} credits={view.credits} stored={Math.max(0, inventoryTotal(view.state.inventory) - (stage.isReady ? flying : 0))} now={now}
            hasSound={hasSound} onSound={toggleSound} onBeds={() => open({ kind: "beds" })} onStore={() => open({ kind: "market" })} onOverview={stage.overview} isPlain={view.state.totalHarvests === 0 && guide !== null}
          />
          {stage.isReady && (
            <WorldLabels
              state={view.state} guide={guide} onFirstBed={() => tapBed(FIRST_BED)} next={next} nextCost={PROPERTIES.find((p) => p.id === next?.propertyId)?.cost ?? 0} nodes={stage.labels}
              onOpen={open} onFindPilot={stage.findPilot}
            />
          )}
          {lookPlot?.cropId && !isRipe(lookPlot, now) && <BedBubble plot={lookPlot} now={now} nodes={stage.labels} />}
          {trayPlot && !trayPlot.cropId && (
            <SeedTray
              view={view} plot={trayPlot} now={now} pictures={stage.pictures} onClose={clear}
              onPick={(cropId) => {
                plant(trayPlot.id, cropId);
                setTrayFor(null);
                setSeed(view.state.properties.flatMap((p) => p.plots).filter((p) => !p.cropId).length > 1 && guide !== "plant" ? cropId : null);
              }}
            />
          )}
          {seed && hasEmptyBed && !isBusy && <SeedInHand name={cropDisplayName(seed)} cropId={seed} pictures={stage.pictures} onDrop={() => setSeed(null)} />}
          {guide && !isBusy && !seed && <Hint text={GUIDE_TEXT[guide]} />}
          <GardenSheets panel={shown} view={view} now={now} pictures={stage.pictures} next={next?.propertyId ?? null} act={sheetAct} onBed={tapBed} onClose={close} />
          {garden.away && !isBusy && <AwayNote report={garden.away} onClose={garden.closeAway} />}
          {found && !shown && !garden.away && <Discovery entry={found} onRead={() => { setFound(null); open({ kind: "notebook" }); }} onClose={() => setFound(null)} />}
          {isDecorPreview && stage.isReady && <DecorPreview stage={stage.stage} />}
        </>
      )}
      <Refusal refusal={garden.refusal} isWaiting={garden.isWaiting} onDone={garden.dismiss} />
    </main>
  );
}
