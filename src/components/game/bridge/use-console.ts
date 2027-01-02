"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "@/components/ui/toaster";
import { nextHktMidnight } from "@/lib/bridge/fleet-action";
import { withPayload, type ConsoleData, type ConsolePayload } from "@/lib/bridge/console-data";
import type { PilotRow } from "@/lib/bridge/pilot-facts";
import type { ConsoleAction } from "@/lib/console-actions";
import type { DailyContractView } from "@/lib/daily-contracts";
import { diffPilotStats, formatStatDelta, type TrackedStat } from "@/lib/ui-stat-deltas";

export interface InventoryItem {
  id: string;
  name: string;
  type: string;
  tier: number;
  bonusType: string;
  bonusAmt: number;
  equipped: boolean;
}

export interface ConsolePilot extends PilotRow {
  id: string;
  callsign: string;
  xp: number;
  credits: number;
  kills: number;
  currentSector: string;
  lastActionAt: string;
  inventory: InventoryItem[];
}

export interface Mission {
  id: string;
  title: string;
  description: string;
  currentCount: number;
  targetCount: number;
  completed: boolean;
  rewardXp: number;
  rewardCredits: number;
}

export type LoadStatus = "loading" | "ready" | "error";
export interface Bump {
  stats: ReadonlySet<TrackedStat>;
  tick: number;
}

type Payload = ConsolePayload<ConsolePilot, Mission> & { inventory?: InventoryItem[]; message?: string; error?: string };
type Reply = { ok: boolean; payload: Payload; offsetMs: number | null };

const MIDNIGHT_GRACE_MS = 2000;
const LOST = "Connection lost. Try again.";
const LOAD_FAILED = "Your pilot could not be loaded. Try again.";

/** Whole seconds only, which leaves the clock slightly behind the server and never ahead. */
function clockOffset(response: Response): number | null {
  const served = Date.parse(response.headers.get("date") ?? "");
  return Number.isNaN(served) ? null : served - Date.now();
}

async function call(url: string, method: "GET" | "POST" | "DELETE" = "GET", body?: object): Promise<Reply> {
  try {
    const response = await fetch(url, {
      method,
      cache: "no-store",
      ...(body ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}),
    });
    const payload = ((await response.json().catch(() => null)) ?? {}) as Payload;
    return { ok: response.ok, payload, offsetMs: clockOffset(response) };
  } catch {
    return { ok: false, payload: { error: LOST }, offsetMs: null };
  }
}

const loadConsole = () => call("/api/game/state");

/** Toasts what changed and returns the stats whose tiles should bump. */
function announceStatChanges(before: ConsolePilot, after: ConsolePilot): Set<TrackedStat> {
  const { deltas, levelUpTo } = diffPilotStats(before, after);
  if (deltas.length > 0) {
    const gained = deltas.some((delta) => delta.amount > 0 && delta.stat !== "fuel");
    toast(deltas.map(formatStatDelta).join(" · "), gained ? "gain" : "loss");
  }
  if (levelUpTo !== null) toast(`Level up! You reached level ${levelUpTo}`, "levelup");
  return new Set(deltas.map((delta) => delta.stat));
}

/** The pilot, missions and daily contracts, with every console command. */
export function useConsole(initialContracts: DailyContractView[]) {
  const [data, setData] = useState<ConsoleData<ConsolePilot, Mission>>({ state: null, missions: [], dailyContracts: initialContracts });
  const [loadStatus, setLoadStatus] = useState<LoadStatus>("loading");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [offsetMs, setOffsetMs] = useState(0);
  /** How many commands were sent. */
  const actions = useRef(0);
  const [bump, setBump] = useState<Bump>({ stats: new Set(), tick: 0 });

  const accept = useCallback((reply: Reply) => {
    if (reply.offsetMs !== null) setOffsetMs(reply.offsetMs);
    setData((current) => withPayload(current, reply.payload));
  }, []);

  const showLoad = useCallback(
    (reply: Reply) => {
      if (!reply.ok) {
        setLoadStatus((current) => (current === "ready" ? current : "error"));
        setMessage(LOAD_FAILED);
        return;
      }
      accept(reply);
      setLoadStatus("ready");
      setMessage((current) => (current === LOAD_FAILED ? "" : current));
    },
    [accept],
  );

  useEffect(() => {
    let active = true;
    void loadConsole().then((reply) => {
      if (active) showLoad(reply);
    });
    return () => {
      active = false;
    };
  }, [showLoad]);

  const refresh = useCallback(async () => {
    setLoadStatus((current) => (current === "error" ? "loading" : current));
    const startedAfter = actions.current;
    const reply = await loadConsole();
    // A command sent meanwhile has newer numbers than this reply.
    if (startedAfter === actions.current) showLoad(reply);
  }, [showLoad]);

  // A failed refresh behind a working console keeps what is on screen and says nothing.
  const refreshQuietly = useCallback(async () => {
    const startedAfter = actions.current;
    const reply = await loadConsole();
    if (reply.ok && startedAfter === actions.current) showLoad(reply);
  }, [showLoad]);

  // Coming back to the tab loads what changed elsewhere, such as a fight in another tab.
  useEffect(() => {
    if (busy) return;
    const reloadWhenSeen = () => {
      if (document.visibilityState === "visible") void refreshQuietly();
    };
    document.addEventListener("visibilitychange", reloadWhenSeen);
    return () => document.removeEventListener("visibilitychange", reloadWhenSeen);
  }, [busy, refreshQuietly]);

  // Contracts change at midnight Hong Kong time, so a page left open fetches the new ones.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const wait = () => {
      const now = Date.now() + offsetMs;
      timer = setTimeout(() => {
        void refreshQuietly();
        wait();
      }, nextHktMidnight(now) - now + MIDNIGHT_GRACE_MS);
    };
    wait();
    return () => clearTimeout(timer);
  }, [offsetMs, refreshQuietly]);

  function celebrate(after: ConsolePilot | null | undefined) {
    if (!data.state || !after) return;
    const stats = announceStatChanges(data.state, after);
    setBump((previous) => ({ stats, tick: previous.tick + 1 }));
  }

  async function run(work: () => Promise<void>) {
    actions.current += 1;
    setBusy(true);
    await work();
    setBusy(false);
  }

  const act = (action: ConsoleAction) =>
    run(async () => {
      const reply = await call("/api/game/action", "POST", { action });
      if (!reply.ok) return setMessage(reply.payload.error ?? "Action failed.");
      celebrate(reply.payload.state);
      accept(reply);
      setMessage(reply.payload.message ?? "Action complete.");
    });

  const claim = (contract: DailyContractView) =>
    run(async () => {
      const reply = await call("/api/game/contracts", "POST", { missionId: contract.id });
      if (!reply.ok) {
        const error = reply.payload.error ?? "Claim failed.";
        toast(error, "loss");
        return setMessage(error);
      }
      accept(reply);
      // Credits and XP changed on the server, so load them before showing what the claim paid.
      const loaded = await loadConsole();
      if (loaded.ok) {
        celebrate(loaded.payload.state);
        accept(loaded);
      }
      setMessage(reply.payload.message ?? "Contract claimed.");
    });

  const setInventory = (change: (items: InventoryItem[]) => InventoryItem[]) =>
    setData((current) =>
      current.state ? { ...current, state: { ...current.state, inventory: change(current.state.inventory) } } : current,
    );

  const toggleEquip = (item: InventoryItem) =>
    run(async () => {
      const reply = await call("/api/game/inventory/equip", "POST", { itemId: item.id, equip: !item.equipped });
      if (!reply.ok) return setMessage(reply.payload.error ?? "Equip failed.");
      const { inventory } = reply.payload;
      if (inventory) setInventory(() => inventory);
      setMessage(item.equipped ? `${item.name} unequipped.` : `${item.name} equipped.`);
    });

  const discard = (item: InventoryItem) =>
    run(async () => {
      if (item.equipped) return setMessage("Unequip it before you discard it.");
      const reply = await call(`/api/game/inventory/${item.id}`, "DELETE");
      if (!reply.ok) return setMessage(reply.payload.error ?? "Discard failed.");
      setInventory((items) => items.filter((other) => other.id !== item.id));
      setMessage(`${item.name} discarded.`);
      toast(`${item.name} discarded`, "info");
    });

  return { data, loadStatus, message, busy, offsetMs, bump, refresh, act, claim, toggleEquip, discard };
}

export type Console = ReturnType<typeof useConsole>;
