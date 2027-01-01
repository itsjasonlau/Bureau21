"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { FleetCommandResponse, FleetState } from "@/lib/fleet/types";
import { isNotOpen, POLL_MS, refreshDelay } from "@/lib/fleet-view/refresh";
import { RequestKeys } from "@/lib/fleet-view/request-keys";

const FOCUS_GAP_MS = 5_000;
const OFFLINE_MESSAGE = "No connection to the station. Check your internet and try again.";

/** Commands the server makes safe to repeat with the same requestKey. */
const KEYED_COMMANDS: readonly FleetCommand[] = ["smelt", "build", "raid", "launch"];

export type FleetCommand =
  | "smelt" | "build" | "raid" | "launch" | "recall" | "defence-hour" | "claim" | "abandon" | "report-seen";

export type FleetSnapshot =
  | { phase: "loading" }
  | { phase: "closed" }
  | { phase: "failed"; message: string }
  | { phase: "ready"; state: FleetState; offsetMs: number; refreshError: string | null };

export type CommandResult = { ok: true; response: FleetCommandResponse } | { ok: false; error: string };

export interface FleetLink {
  snapshot: FleetSnapshot;
  refresh: () => Promise<void>;
  send: (command: FleetCommand, body: object) => Promise<CommandResult>;
}

type Reply<T> = { status: number; data: T } | { status: number | null; error: string };

async function request<T>(url: string, init?: RequestInit): Promise<Reply<T>> {
  try {
    const res = await fetch(url, { cache: "no-store", ...init });
    const data = (await res.json().catch(() => null)) as (T & { error?: string }) | null;
    if (res.ok && data) return { status: res.status, data };
    return { status: res.status, error: data?.error ?? "The station did not answer properly. Try again." };
  } catch {
    return { status: null, error: OFFLINE_MESSAGE };
  }
}

/** Keeps the newest state; answers can arrive out of order. */
function withState(previous: FleetSnapshot, state: FleetState): FleetSnapshot {
  const serverNow = Date.parse(state.now);
  const isOlder = previous.phase === "ready" && Date.parse(previous.state.now) > serverNow;
  if (isOlder) return previous;
  return { phase: "ready", state, offsetMs: serverNow - Date.now(), refreshError: null };
}

function withFailure(previous: FleetSnapshot, status: number | null, message: string): FleetSnapshot {
  if (isNotOpen(status, message)) return { phase: "closed" };
  if (previous.phase === "ready") return { ...previous, refreshError: message };
  return { phase: "failed", message };
}

/** While the tab is visible: polls, refetches when a countdown runs out and when the player comes back. */
function useAutoRefresh(snapshot: FleetSnapshot, refresh: () => Promise<void>) {
  const lastRefreshAt = useRef(0);
  const [round, setRound] = useState(0);

  useEffect(() => {
    if (snapshot.phase !== "ready") return;
    const wait = snapshot.refreshError
      ? POLL_MS
      : refreshDelay(snapshot.state, Date.now() + snapshot.offsetMs, Math.random());
    const timer = setTimeout(() => {
      if (document.visibilityState === "visible") void refresh();
      setRound((value) => value + 1);
    }, wait);
    return () => clearTimeout(timer);
  }, [snapshot, refresh, round]);

  useEffect(() => {
    const onReturn = () => {
      if (document.visibilityState !== "visible" || Date.now() - lastRefreshAt.current < FOCUS_GAP_MS) return;
      lastRefreshAt.current = Date.now();
      void refresh();
    };
    window.addEventListener("focus", onReturn);
    document.addEventListener("visibilitychange", onReturn);
    return () => {
      window.removeEventListener("focus", onReturn);
      document.removeEventListener("visibilitychange", onReturn);
    };
  }, [refresh]);
}

export function useFleet(): FleetLink {
  const [snapshot, setSnapshot] = useState<FleetSnapshot>({ phase: "loading" });
  const [keys] = useState(() => new RequestKeys());

  const refresh = useCallback(async () => {
    const reply = await request<{ state: FleetState }>("/api/game/fleet/state");
    setSnapshot((previous) =>
      "data" in reply ? withState(previous, reply.data.state) : withFailure(previous, reply.status, reply.error),
    );
  }, []);

  const send = useCallback(
    async (command: FleetCommand, body: object): Promise<CommandResult> => {
      const payload = KEYED_COMMANDS.includes(command) ? { ...body, requestKey: keys.keyFor(command, body) } : body;
      const reply = await request<FleetCommandResponse>(`/api/game/fleet/${command}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      keys.settle(command, body, reply.status);
      if (!("data" in reply)) {
        void refresh();
        return { ok: false, error: reply.error };
      }
      setSnapshot((previous) => withState(previous, reply.data.state));
      return { ok: true, response: reply.data };
    },
    [keys, refresh],
  );

  useEffect(() => {
    const first = setTimeout(() => void refresh(), 0);
    return () => clearTimeout(first);
  }, [refresh]);

  useAutoRefresh(snapshot, refresh);

  return { snapshot, refresh, send };
}

/** One form's command: busy flag, error text and a guard against double presses. */
export function useFleetAction(send: FleetLink["send"]) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const running = useRef(false);

  const run = useCallback(
    async (command: FleetCommand, body: object): Promise<FleetCommandResponse | null> => {
      if (running.current) return null;
      running.current = true;
      setBusy(true);
      setError(null);
      const result = await send(command, body);
      running.current = false;
      setBusy(false);
      if (result.ok) return result.response;
      setError(result.error);
      return null;
    },
    [send],
  );

  const clearError = useCallback(() => setError(null), []);
  return { busy, error, run, clearError };
}
