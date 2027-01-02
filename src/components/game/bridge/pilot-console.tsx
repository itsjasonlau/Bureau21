"use client";

import { useState } from "react";
import { ConsoleGear } from "@/components/game/bridge/console-gear";
import { ConsoleOps } from "@/components/game/bridge/console-ops";
import { ConsoleTabs, panelId, tabId, type ConsoleTab } from "@/components/game/bridge/console-tabs";
import { ProgressBar } from "@/components/game/bridge/progress-bar";
import type { Console, Mission } from "@/components/game/bridge/use-console";
import { ActionButton } from "@/components/ui/action-button";
import { Skeleton } from "@/components/ui/skeleton";

function OneTimeJobs({ missions }: { missions: readonly Mission[] }) {
  if (missions.length === 0) return <p className="px-4 py-6 text-[14px] text-ink-muted">No jobs right now.</p>;
  return (
    <>
      <p className="border-b border-edge px-4 py-3 text-[14px] text-ink-muted">Each job pays once, on its own, when you finish it. Use the Actions tab to work on them.</p>
      <ul className="divide-y divide-edge">
        {[...missions].sort((a, b) => a.targetCount - b.targetCount).map((mission) => (
          <li key={mission.id} className="px-4 py-3.5">
            <div className="flex items-baseline justify-between gap-3">
              <p className="text-[15px] font-semibold text-ink">{mission.title}</p>
              {mission.completed ? <p className="shrink-0 text-[14px] font-semibold text-success">Paid</p> : null}
            </div>
            <p className="mb-2.5 mt-1 text-[14px] leading-snug text-ink-muted">
              {mission.description.replace(/\.?$/, ".")} Pays {mission.rewardCredits} credits and {mission.rewardXp} XP.
            </p>
            <ProgressBar label={`${mission.title} progress`} value={mission.currentCount} max={mission.targetCount} />
          </li>
        ))}
      </ul>
    </>
  );
}

function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading your pilot" className="space-y-4 p-4">
      <Skeleton className="h-14 w-full" />
      <div className="grid grid-cols-2 gap-2.5 md:grid-cols-5">
        {Array.from({ length: 5 }, (_, index) => (
          <Skeleton key={index} className="h-[104px]" />
        ))}
      </div>
    </div>
  );
}

function LoadFailed({ onRetry }: { onRetry: () => void }) {
  return (
    <div role="alert" className="px-4 py-6">
      <p className="text-sm text-ink">Your pilot could not be loaded.</p>
      <ActionButton className="mt-3" onClick={onRetry}>
        Try again
      </ActionButton>
    </div>
  );
}

export function PilotConsole({ game }: { game: Console }) {
  const [tab, setTab] = useState<ConsoleTab>("ops");
  const { state: pilot, missions } = game.data;
  const panel = (name: ConsoleTab) => ({ role: "tabpanel", id: panelId(name), "aria-labelledby": tabId(name), hidden: tab !== name });
  return (
    <section id="console" aria-labelledby="console-title" className="ui-panel scroll-mt-28 overflow-hidden">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-1 border-b border-edge px-4 pt-1.5">
        <h2 id="console-title" className="py-2.5 text-[18px] font-semibold text-ink">
          Pilot console
        </h2>
        <div className="-ml-2 sm:ml-0">
          <ConsoleTabs
            tab={tab}
            onChange={setTab}
            labels={{ ops: "Actions", gear: pilot ? `Gear (${pilot.inventory.length})` : "Gear", missions: "One-time jobs" }}
          />
        </div>
      </div>
      {!pilot && game.loadStatus === "loading" ? <Loading /> : null}
      {!pilot && game.loadStatus === "error" ? <LoadFailed onRetry={() => void game.refresh()} /> : null}
      {pilot ? (
        <>
          <div {...panel("ops")}>
            <ConsoleOps pilot={pilot} game={game} />
          </div>
          <div {...panel("gear")}>
            <ConsoleGear items={pilot.inventory} game={game} />
          </div>
          <div {...panel("missions")}>
            <OneTimeJobs missions={missions} />
          </div>
        </>
      ) : null}
      <p aria-live="polite" className={game.message && pilot ? "border-t border-edge px-4 py-3 text-[15px] leading-relaxed text-ink" : "sr-only"}>
        {game.message}
      </p>
    </section>
  );
}
