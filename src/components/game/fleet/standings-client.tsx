"use client";

import "./fleet.css";
import { useCallback, useEffect, useRef, useState } from "react";
import { ShipArt } from "@/components/game/fleet/art";
import { BOARDS, StandingsBoard } from "@/components/game/fleet/standings-board";
import { ActionButton } from "@/components/ui/action-button";
import { Panel } from "@/components/ui/panel";
import { Skeleton } from "@/components/ui/skeleton";
import { STANDING_KEYS, type StandingKey, type StandingsResponse } from "@/lib/fleet/types";
import { formatDuration, formatMoment } from "@/lib/fleet-view/format";

/** Older than this and the server is already making a new count, so it is worth asking again. */
const STALE_MS = 2 * 60_000;
const ASK_AGAIN_MS = 5_000;
const AGE_TICK_MS = 30_000;
const FAILED = "The standings did not load. Check your internet and try again.";

type Load = { phase: "loading" } | { phase: "failed"; message: string } | { phase: "ready"; data: StandingsResponse; readAt: number };

async function readStandings(signal: AbortSignal): Promise<Load> {
  const res = await fetch("/api/game/fleet/standings", { cache: "no-store", signal });
  const body = (await res.json().catch(() => null)) as (StandingsResponse & { error?: string }) | null;
  if (!res.ok || !body?.boards) return { phase: "failed", message: body?.error ?? FAILED };
  // The server's own clock, so a wrong one on the device does not change the age.
  return { phase: "ready", data: body, readAt: Date.parse(res.headers.get("date") ?? "") || Date.now() };
}

function useStandings() {
  const [load, setLoad] = useState<Load>({ phase: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    readStandings(controller.signal)
      .then(setLoad)
      .catch(() => {
        if (!controller.signal.aborted) setLoad({ phase: "failed", message: FAILED });
      });
    return () => controller.abort();
  }, [attempt]);

  const isStale = load.phase === "ready" && load.readAt - Date.parse(load.data.updatedAt) > STALE_MS;
  const askedAgain = useRef(false);
  useEffect(() => {
    if (!isStale || askedAgain.current) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      askedAgain.current = true;
      readStandings(controller.signal)
        .then((next) => {
          if (next.phase === "ready") setLoad(next);
        })
        .catch(() => undefined); // The older standings stay, with their age.
    }, ASK_AGAIN_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [isStale]);

  const retry = useCallback(() => {
    setLoad({ phase: "loading" });
    setAttempt((count) => count + 1);
  }, []);
  return { load, retry };
}

/** A board to open, with the player's own place on it. */
function BoardChoice({ board, data, isOpen, onOpen }: { board: StandingKey; data: StandingsResponse; isOpen: boolean; onOpen: () => void }) {
  const { you } = data.boards[board];
  const { title, format } = BOARDS[board];
  return (
    <button
      type="button"
      aria-pressed={isOpen}
      onClick={onOpen}
      className={`flex min-h-[72px] flex-col items-start border-t-2 px-3 py-3 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent sm:px-5 ${
        isOpen ? "border-accent bg-accent/[0.14]" : "border-edge bg-[#04090d]/50 hover:border-ink-faint hover:bg-accent/[0.07] active:bg-accent/[0.14]"
      }`}
    >
      <span className={`text-[13px] font-semibold leading-tight ${isOpen ? "text-accent" : "text-ink"}`}>{title}</span>
      <span className="mt-auto pt-2 text-xl font-semibold leading-tight tabular-nums text-ink sm:text-3xl">
        {you.place === null ? <span className="text-ink-muted">No place</span> : `#${you.place}`}
      </span>
      <span className="text-[12px] tabular-nums text-ink-muted">{you.place === null ? "yet" : format(you.value)}</span>
    </button>
  );
}

/** How old the standings are, counting on while the page stays open. */
function Age({ ms }: { ms: number }) {
  const [open, setOpen] = useState(0);
  useEffect(() => {
    const startedAt = Date.now();
    const ticker = setInterval(() => setOpen(Date.now() - startedAt), AGE_TICK_MS);
    return () => clearInterval(ticker);
  }, []);
  const age = Math.max(0, ms + open);
  return <p className="px-1 text-[12px] text-ink-muted">Counted {age < 60_000 ? "less than a minute" : formatDuration(age)} ago.</p>;
}

function Season({ data, readAt }: { data: StandingsResponse; readAt: number }) {
  const [open, setOpen] = useState<StandingKey>("landDays");
  const started = formatMoment(Date.parse(data.season.startsAt), readAt);
  return (
    <div className="space-y-5">
      <section aria-labelledby="season-title" className="fleet-space fleet-bay overflow-hidden rounded-panel ring-1 ring-edge">
        <ShipArt
          ship="inspector"
          sizes="(min-width: 640px) 400px, 240px"
          eager
          className="fleet-hull fleet-rolled-out absolute right-[-3rem] top-[-1.5rem] h-auto w-[240px] sm:right-4 sm:top-[-3.5rem] sm:w-[400px]"
        />
        <div className="fleet-label relative px-4 pb-8 pt-24 sm:px-6 sm:pb-12 sm:pt-12">
          <h2 id="season-title" className="font-display text-2xl leading-tight text-ink sm:text-4xl">
            {data.season.name}
          </h2>
          <p className="mt-1 text-[13px] text-ink-muted">Started {started}</p>
        </div>
        <div role="group" aria-label="Boards, with your place on each" className="relative grid grid-cols-3">
          {STANDING_KEYS.map((key) => (
            <BoardChoice key={key} board={key} data={data} isOpen={open === key} onOpen={() => setOpen(key)} />
          ))}
        </div>
      </section>
      <StandingsBoard key={open} kind={open} board={data.boards[open]} />
      <Age key={`${data.updatedAt} ${readAt}`} ms={readAt - Date.parse(data.updatedAt)} />
    </div>
  );
}

/** Season standings. Read once, when the page is opened. */
export function StandingsClient() {
  const { load, retry } = useStandings();
  if (load.phase === "ready") return <Season data={load.data} readAt={load.readAt} />;
  if (load.phase === "failed") {
    return (
      <Panel padding="lg" className="max-w-xl">
        <h2 className="font-display text-base uppercase tracking-[0.06em]">Standings could not load</h2>
        <p role="alert" className="mt-2 text-sm leading-relaxed text-ink-muted">{load.message}</p>
        <ActionButton variant="primary" className="mt-5" onClick={retry}>
          Try again
        </ActionButton>
      </Panel>
    );
  }
  return (
    <div>
      <p role="status" className="sr-only">Loading season standings</p>
      <div aria-hidden="true" className="space-y-5">
        <Skeleton className="h-[260px]" />
        <Skeleton className="h-[320px]" />
      </div>
    </div>
  );
}
