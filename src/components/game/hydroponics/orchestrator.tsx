"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CROPS, EQUIPMENT, PROPERTIES, TECH_TREE } from "@/lib/hydroponics/config";
import type { HydroponicsGameState } from "@/lib/hydroponics/types";
import type { StaffRole } from "@/lib/hydroponics/config";
import type { OfflineReport } from "@/lib/hydroponics/engine";
import type { HydroponicsAction } from "@/lib/hydroponics/server-actions";
import { getCurrentSeason, getInventoryCap, getSeasonTimeRemaining, inventoryTotal } from "@/lib/hydroponics/engine";

import { whole } from "@/components/game/sheet/amount";
import { Panel } from "@/components/ui/panel";
import { Skeleton } from "@/components/ui/skeleton";
import { formatWait, isRipe } from "@/lib/garden/growth";
import { findPlot } from "@/lib/garden/predict";
import { cropDisplayName } from "@/lib/hydroponics/display";
import { ActivityLog } from "./activity-log";
import { CropArtProvider } from "./crop-art";
import { EquipmentPanel } from "./equipment-panel";
import { Outcome } from "./farm-parts";
import { FarmTabs, type FarmTab } from "./farm-tabs";
import { gradeName, placeName, seasonText } from "./farm-text";
import { MarketPanel, type Sale } from "./market-panel";
import { PlotGrid } from "./plot-grid";
import { PropertySelector } from "./property-selector";
import { StaffPanel } from "./staff-panel";
import { TechTreePanel } from "./tech-tree-panel";
import { WelcomeBackModal, hasAwayNews } from "./welcome-back-modal";

/** The part of the page a press came from. Its answer is shown there. */
type Area = "plots" | "sell" | "tab";

const HYDROPONICS_API = "/api/game/hydroponics";
const CLOCK_TICK_MS = 1000;
const SAVE_FAILED_MESSAGE = "That was not saved. Try again.";
const LOAD_FAILED_MESSAGE = "Your farm did not load. Reload the page to try again.";
const OFFLINE_MESSAGE = "Connection problem. That was not saved. Try again.";

/** What the server sends back after a load or an action. The server owns state and credits. */
interface ServerSnapshot {
  state?: HydroponicsGameState;
  credits?: number;
  serverNow?: number;
  offline?: OfflineReport | null;
  error?: string;
}

export function HydroponicsOrchestrator() {
  const [state, setState] = useState<HydroponicsGameState | null>(null);
  const [credits, setCredits] = useState(0);
  const [selectedPropId, setSelectedPropId] = useState("p1");
  const [tab, setTab] = useState<FarmTab>("places");
  const [area, setArea] = useState<Area>("plots");
  const [news, setNews] = useState<string | null>(null);
  const [sale, setSale] = useState<(Omit<Sale, "total"> & { earnedBefore: number }) | null>(null);
  /** What is on its way to the server, such as "plot:p1_0". */
  const [busy, setBusy] = useState<readonly string[]>([]);
  const [offlineReport, setOfflineReport] = useState<OfflineReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [pendingActions, setPendingActions] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  // Server clock minus browser clock, so countdowns agree with the server's timers.
  const clockOffsetRef = useRef(0);
  // The newest state the server sent, for messages written right after an action.
  const latestRef = useRef<HydroponicsGameState | null>(null);
  // Actions are sent one at a time, in click order.
  const queueRef = useRef<Promise<unknown>>(Promise.resolve());

  const applySnapshot = useCallback((data: ServerSnapshot): boolean => {
    if (!data.state || typeof data.credits !== "number") return false;
    latestRef.current = data.state;
    setState(data.state);
    setCredits(data.credits);
    if (typeof data.serverNow === "number") {
      clockOffsetRef.current = data.serverNow - Date.now();
      setNow(data.serverNow);
    }
    return true;
  }, []);

  // Load initial state
  useEffect(() => {
    fetch(HYDROPONICS_API)
      .then((r) => r.json())
      .then((data: ServerSnapshot) => {
        if (data.error || !applySnapshot(data)) { setError(data.error ?? LOAD_FAILED_MESSAGE); return; }
        if (data.offline) setOfflineReport(data.offline);
        const firstProperty = data.state?.properties[0];
        if (firstProperty) setSelectedPropId(firstProperty.id);
      })
      .catch(() => setError(LOAD_FAILED_MESSAGE))
      .finally(() => setLoading(false));
  }, [applySnapshot]);

  // Tick timer for live countdowns
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now() + clockOffsetRef.current), CLOCK_TICK_MS);
    return () => clearInterval(id);
  }, []);

  /**
   * Sends one action to the server and adopts the state it returns.
   * Nothing is applied locally first, so a failed save never leaves the
   * screen showing progress the server does not have. Resolves to true on success.
   */
  const act = useCallback((action: HydroponicsAction): Promise<boolean> => {
    setActionError(null);
    setPendingActions((n) => n + 1);

    const send = async (): Promise<boolean> => {
      try {
        const res = await fetch(HYDROPONICS_API, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(action),
        });
        const data: ServerSnapshot | null = await res.json().catch(() => null);
        if (!res.ok || !data || !applySnapshot(data)) {
          setActionError(data?.error ?? SAVE_FAILED_MESSAGE);
          return false;
        }
        return true;
      } catch {
        setActionError(OFFLINE_MESSAGE);
        return false;
      } finally {
        setPendingActions((n) => n - 1);
      }
    };

    const result = queueRef.current.then(send);
    queueRef.current = result;
    return result;
  }, [applySnapshot]);

  // Derived
  if (loading) return <div><p role="status" className="sr-only">Loading your farm</p><Skeleton className="h-96 w-full" /></div>;
  if (error || !state) return <Panel><p role="alert" className="text-[16px] text-danger">{error ?? LOAD_FAILED_MESSAGE}</p></Panel>;

  const selectedProp = state.properties.find((p) => p.id === selectedPropId);
  const season = getCurrentSeason(state.seasonEpoch, now);
  const maxTier = state.properties.reduce((m, p) => {
    const d = PROPERTIES.find((x) => x.id === p.id);
    return Math.max(m, d?.tier ?? 0);
  }, 0);
  const unlockedCrops = CROPS.filter((c) => c.unlockTier <= maxTier).map((c) => c.id);

  // ── Handlers: each one is a single server-validated action ──

  /** Sends the action, keeps its button waiting, then says what happened where it was pressed. */
  const run = (key: string, from: Area, action: HydroponicsAction, success: string | null | (() => string)): Promise<boolean> => {
    setBusy((keys) => [...keys, key]);
    setArea(from);
    setNews(null);
    return act(action).then((ok) => {
      setBusy((keys) => keys.filter((other) => other !== key));
      if (ok) setNews(typeof success === "function" ? success() : success);
      return ok;
    });
  };
  const isBusy = (key: string) => busy.includes(key);

  const handlePlant = (plotId: string, cropId: string) => {
    void run(`plot:${plotId}`, "plots", { action: "plant", plotId, cropId }, `${cropDisplayName(cropId)} is growing.`);
  };
  const handleHarvest = (plotId: string) => {
    const plot = findPlot(state, plotId);
    const picked = plot?.cropId ? `${whole(plot.yieldAmount)} ${gradeName(plot.qualityTier)} ${cropDisplayName(plot.cropId)}` : "Your harvest";
    void run(`plot:${plotId}`, "plots", { action: "harvest", plotId }, `${picked} went to your store, ready to sell.`);
  };
  const handleHarvestAll = () => {
    const propertyId = selectedPropId;
    void run("harvestAll", "plots", { action: "harvestAll", propertyId }, () => {
      const isSomeLeft = latestRef.current?.properties.find((place) => place.id === propertyId)?.plots.some((plot) => isRipe(plot, now));
      return isSomeLeft ? "Your store filled up. Sell some, then harvest the rest." : "Your harvest went to your store, ready to sell.";
    });
  };
  const handleReplantAll = () => { void run("replantAll", "plots", { action: "replantAll", propertyId: selectedPropId }, "Your new seeds are growing."); };
  const handleSell = (cropId: string, tier: number, amount: number) => {
    if (amount <= 0) return;
    const earnedBefore = state.totalCreditsEarned;
    setSale(null);
    void run("sell", "sell", { action: "sell", cropId, tier, amount }, null).then((ok) => { if (ok) setSale({ cropId, tier, amount, earnedBefore }); });
  };
  const handleBuyProperty = (propertyId: string) => {
    void run(`place:${propertyId}`, "tab", { action: "buyProperty", propertyId }, `${placeName(propertyId)} is yours. Its plots are shown above.`).then((ok) => { if (ok) setSelectedPropId(propertyId); });
  };
  const handleHireStaff = (role: StaffRole, skillLevel: number) => {
    void run(`hire:${role}`, "tab", { action: "hireStaff", role, skillLevel }, "Hired. Now choose a place for them to work.");
  };
  const handleFireStaff = (staffId: string) => { void run(`staff:${staffId}`, "tab", { action: "fireStaff", staffId }, "They have left your farm."); };
  const handleAssignStaff = (staffId: string, propertyId: string | null) => {
    void run(`staff:${staffId}`, "tab", { action: "assignStaff", staffId, propertyId }, propertyId ? `They now work in ${placeName(propertyId)}.` : "They have no place to work now.");
  };
  const handleUnlockTech = (techId: string) => {
    void run(`research:${techId}`, "tab", { action: "unlockTech", techId }, `${TECH_TREE.find((t) => t.id === techId)?.name ?? "Research"} is done.`);
  };
  const handleUpgradeEquipment = (propertyId: string, equipmentId: string) => {
    void run(`equipment:${propertyId}:${equipmentId}`, "tab", { action: "upgradeEquipment", propertyId, equipmentId }, `${EQUIPMENT.find((e) => e.id === equipmentId)?.name ?? "Equipment"} is one level higher.`);
  };
  const pickTab = (next: FarmTab) => {
    setTab(next);
    if (area === "tab") {
      setNews(null);
      setActionError(null);
    }
  };
  /** An answer about the plots of one place must not stay above the plots of another. */
  const switchPlace = (propertyId: string) => {
    setSelectedPropId(propertyId);
    setNews(null);
    setActionError(null);
  };
  /** The plots are far above this button on a phone, so the page goes there too. */
  const showPlace = (propertyId: string) => {
    switchPlace(propertyId);
    document.getElementById("farm-plots-title")?.focus();
  };
  const answer = (from: Area) => (area === from ? { news, error: actionError } : {});
  const hasOutdoor = state.properties.some((p) => p.plots.some((plot) => plot.plotType === "outdoor"));

  return (
    <CropArtProvider>
      <div className="space-y-4">
        {offlineReport && hasAwayNews(offlineReport) ? <WelcomeBackModal report={offlineReport} onClose={() => setOfflineReport(null)} /> : null}

        <div className="flex flex-wrap items-baseline gap-x-8 gap-y-1 text-[16px] text-ink-muted">
          <p><strong className="text-[20px] font-semibold tabular-nums text-ink">{whole(credits)}</strong> credits</p>
          <p><strong className="text-[20px] font-semibold tabular-nums text-ink">{whole(state.researchPoints)}</strong> {state.researchPoints === 1 ? "research point" : "research points"}</p>
          {hasOutdoor ? <p className="text-[14px]">{season.name} for {formatWait(getSeasonTimeRemaining(state.seasonEpoch, now))}. {seasonText(season)}</p> : null}
          <p aria-live="polite" className="text-[14px]">{pendingActions > 0 ? "Saving" : ""}</p>
        </div>

        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          {selectedProp ? (
            <PlotGrid
              property={selectedProp}
              state={state}
              now={now}
              credits={credits}
              unlockedCrops={unlockedCrops}
              isBusy={isBusy}
              {...answer("plots")}
              onSelect={switchPlace}
              onPlant={handlePlant}
              onHarvest={handleHarvest}
              onHarvestAll={handleHarvestAll}
              onReplantAll={handleReplantAll}
            />
          ) : null}
          <MarketPanel
            state={state}
            credits={credits}
            sale={sale ? { ...sale, total: state.totalCreditsEarned - sale.earnedBefore } : null}
            error={answer("sell").error}
            isSelling={isBusy("sell")}
            onSell={handleSell}
            onClose={() => setSale(null)}
          />
        </div>

        <FarmTabs current={tab} onPick={pickTab}>
          {tab === "places" ? <PropertySelector owned={state.properties} selectedId={selectedPropId} credits={credits} isBusy={isBusy} onSelect={showPlace} onBuy={handleBuyProperty} /> : null}
          {tab === "equipment" && selectedProp ? <EquipmentPanel property={selectedProp} credits={credits} isBusy={isBusy} onUpgrade={handleUpgradeEquipment} /> : null}
          {tab === "staff" ? <StaffPanel state={state} credits={credits} isBusy={isBusy} onHire={handleHireStaff} onFire={handleFireStaff} onAssign={handleAssignStaff} /> : null}
          {tab === "research" ? <TechTreePanel state={state} isBusy={isBusy} onUnlock={handleUnlockTech} /> : null}
          {tab === "log" ? <ActivityLog log={state.eventLog} /> : null}
          <div className={answer("tab").news || answer("tab").error ? "sticky bottom-20 mt-4 rounded-control border border-edge-strong bg-surface-raised px-4 pb-3 md:bottom-4" : undefined}><Outcome {...answer("tab")} /></div>
        </FarmTabs>
      </div>
    </CropArtProvider>
  );
}
