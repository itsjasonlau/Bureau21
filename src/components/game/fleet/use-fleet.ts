"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { FleetCommandResponse, FleetState } from "@/lib/fleet/types";
import { POLL_MS, refreshDelay } from "@/lib/fleet-view/refresh";
import { isDefinite, RequestKeys } from "@/lib/fleet-view/request-keys";
import { isOlder, withFailure, withState, type FleetSnapshot } from "@/lib/fleet-view/snapshot";

const FOCUS_GAP_MS = 5_000;
const OFFLINE_MESSAGE = "No connection to the station. Check your internet and try again.";

/** Commands the server makes safe to repeat with the same requestKey. */
const KEYED_COMMANDS: readonly FleetCommand[] = ["smelt", "build", "raid", "launch", "dock-upgrade"];

export type FleetCommand =
  | "smelt" | "build" | "raid" | "launch" | "recall" | "defence-hour" | "claim" | "abandon" | "report-seen" | "dock-upgrade";

export type CommandResult = { ok: true; response: FleetCommandResponse } | { ok: false; error: string };

type LateAnswer = (response: FleetCommandResponse) => void;

export interface FleetLink {
  snapshot: FleetSnapshot;
  refresh: () => Promise<void>;
  send: (command: FleetCommand, body: object, onLate?: LateAnswer) => Promise<CommandResult>;
}

type Reply<T> = { status: number; data: T } | { status: number | null; error: string };

async function request<T>(url: string, init?: RequestInit): Promise<Reply<T>> {
  try {
    const res = await fetch(url, { cache: "no-store", ...init });
    const data = (await res.json().catch(() => null)) as (T & { error?: string }) | null;
    if (res.ok && data) return { status: res.status, data };
    // A good status with a broken body means the command may have gone through.
    return { status: res.ok ? null : res.status, error: data?.error ?? "The station did not answer properly. Try again." };
  } catch {
    return { status: null, error: OFFLINE_MESSAGE };
  }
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
  const seen = useRef<FleetState | null>(null);

  const accept = useCallback(
    (state: FleetState) => {
      if (isOlder(state, seen.current)) return;
      seen.current = state;
      setSnapshot((previous) => withState(previous, state, Date.now()));
      keys.reconcile(state, Date.now());
    },
    [keys],
  );

  const refresh = useCallback(async () => {
    const reply = await request<{ state: FleetState }>("/api/game/fleet/state");
    if ("data" in reply) accept(reply.data.state);
    else setSnapshot((previous) => withFailure(previous, reply.status, reply.error));
  }, [accept]);

  const send = useCallback(
    async (command: FleetCommand, body: object, onLate?: LateAnswer): Promise<CommandResult> => {
      const isKeyed = KEYED_COMMANDS.includes(command);
      const payload = isKeyed ? { ...body, requestKey: keys.keyFor(command, body, seen.current, Date.now()) } : body;
      const reply = await request<FleetCommandResponse>(`/api/game/fleet/${command}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (isDefinite(reply.status)) keys.settle(command, body);
      else if (isKeyed && onLate) keys.watch(command, body, onLate);
      if (!("data" in reply)) {
        void refresh();
        return { ok: false, error: reply.error };
      }
      accept(reply.data.state);
      return { ok: true, response: reply.data };
    },
    [keys, refresh, accept],
  );

  useEffect(() => {
    const first = setTimeout(() => void refresh(), 0);
    return () => clearTimeout(first);
  }, [refresh]);

  useAutoRefresh(snapshot, refresh);
  return { snapshot, refresh, send };
}

/**
 * One form's command: busy flag, error text and a guard against double presses.
 * `onDone` also runs when the answer was lost but a later state shows the
 * command went through, so the form never asks for it a second time.
 */
export function useFleetAction(send: FleetLink["send"]) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const running = useRef(false);

  const run = useCallback(
    async (command: FleetCommand, body: object, onDone: LateAnswer): Promise<void> => {
      if (running.current) return;
      running.current = true;
      setBusy(true);
      setError(null);
      const result = await send(command, body, (response) => {
        setError(null);
        onDone(response);
      });
      running.current = false;
      setBusy(false);
      if (result.ok) onDone(result.response);
      else setError(result.error);
    },
    [send],
  );

  const clearError = useCallback(() => setError(null), []);
  return { busy, error, run, clearError };
}
