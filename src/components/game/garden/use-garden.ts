"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { OfflineReport } from "@/lib/hydroponics/engine";
import type { HydroponicsAction } from "@/lib/hydroponics/server-actions";
import type { HydroponicsGameState } from "@/lib/hydroponics/types";
import { predictAll, type GardenView, type PendingAction } from "@/lib/garden/predict";
import { leftUndone, nextBatch } from "@/lib/garden/queue";

const API = "/api/game/hydroponics";
const TOO_MANY = 429;
const DEFAULT_WAIT_S = 5;
const OFFLINE_TEXT = "No connection, so that did not go through. Try again in a moment.";
const FAILED_TEXT = "That did not go through. Try again.";
const PARTLY_TEXT = "Some beds could not be done. The store may be full, or credits ran out.";

interface Reply {
  state?: HydroponicsGameState;
  credits?: number;
  serverNow?: number;
  offline?: OfflineReport | null;
  error?: string;
}

export interface Garden {
  view: GardenView | null;
  clockOffset: number;
  away: OfflineReport | null;
  /** Why the save could not be loaded. */
  loadError: string | null;
  /** Why the last action was undone. */
  refusal: { id: number; text: string } | null;
  /** The server asked for a pause; actions are still in line. */
  isWaiting: boolean;
  act: (action: HydroponicsAction) => void;
  /** The newest picture, including taps React has not drawn yet. A fast sweep needs it. */
  peek: () => GardenView | null;
  refuse: (text: string) => void;
  dismiss: () => void;
  closeAway: () => void;
}

const pause = (seconds: number) => new Promise<void>((done) => setTimeout(done, seconds * 1000));

export function useGarden(): Garden {
  const [view, setView] = useState<GardenView | null>(null);
  const [clockOffset, setClockOffset] = useState(0);
  const [away, setAway] = useState<OfflineReport | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [refusal, setRefusal] = useState<Garden["refusal"]>(null);
  const [isWaiting, setIsWaiting] = useState(false);
  const confirmed = useRef<GardenView | null>(null);
  const newest = useRef<GardenView | null>(null);
  const pending = useRef<readonly PendingAction[]>([]);
  const offset = useRef(0);
  const ids = useRef(0);
  const isSending = useRef(false);

  const show = useCallback(() => {
    if (!confirmed.current) return;
    newest.current = predictAll(confirmed.current, pending.current);
    setView(newest.current);
  }, []);

  const adopt = useCallback((reply: Reply): boolean => {
    if (!reply.state || typeof reply.credits !== "number") return false;
    confirmed.current = { state: reply.state, credits: reply.credits };
    if (typeof reply.serverNow === "number") {
      offset.current = reply.serverNow - Date.now();
      setClockOffset(offset.current);
    }
    return true;
  }, []);

  const refuse = useCallback((text: string) => setRefusal({ id: ++ids.current, text }), []);

  const load = useCallback(async (): Promise<Reply | null> => {
    const reply: Reply | null = await fetch(API).then((r) => r.json()).catch(() => null);
    return reply && adopt(reply) ? reply : null;
  }, [adopt]);

  useEffect(() => {
    let isCurrent = true;
    void load().then((reply) => {
      if (!isCurrent) return;
      if (!reply) { setLoadError("Your garden could not be loaded. Check your connection and reload the page."); return; }
      if (reply.offline) setAway(reply.offline);
      show();
    });
    return () => { isCurrent = false; };
  }, [load, show]);

  const send = useCallback(async () => {
    if (isSending.current) return;
    isSending.current = true;
    while (pending.current.length > 0 && confirmed.current) {
      const batch = nextBatch(confirmed.current.state, pending.current, Date.now() + offset.current);
      if (!batch) break;
      const drop = () => { pending.current = pending.current.filter((p) => !batch.ids.includes(p.id)); };
      try {
        const res = await fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(batch.request) });
        if (res.status === TOO_MANY) {
          // Nothing was refused, the server only wants a slower pace. Keep the line and try again.
          setIsWaiting(true);
          await pause(Number(res.headers.get("Retry-After")) || DEFAULT_WAIT_S);
          setIsWaiting(false);
          continue;
        }
        const reply: Reply | null = await res.json().catch(() => null);
        const asked = pending.current.filter((p) => batch.ids.includes(p.id)).map((p) => p.action);
        drop();
        if (res.ok && reply && adopt(reply)) {
          if (asked.length > 1 && confirmed.current && leftUndone(confirmed.current.state, asked) > 0) refuse(PARTLY_TEXT);
        } else {
          refuse(reply?.error ?? FAILED_TEXT);
          // Our picture was wrong somewhere, so take the server's.
          await load();
        }
      } catch {
        drop();
        refuse(OFFLINE_TEXT);
      }
      show();
    }
    isSending.current = false;
  }, [adopt, load, refuse, show]);

  const act = useCallback((action: HydroponicsAction) => {
    pending.current = [...pending.current, { id: ++ids.current, action, at: Date.now() + offset.current }];
    show();
    void send();
  }, [send, show]);

  return {
    view, clockOffset, away, loadError, refusal, isWaiting, act, refuse,
    peek: useCallback(() => newest.current, []),
    dismiss: useCallback(() => setRefusal(null), []),
    closeAway: useCallback(() => setAway(null), []),
  };
}
