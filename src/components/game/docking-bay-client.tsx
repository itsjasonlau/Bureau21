"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { waitText, whole } from "@/components/game/sheet/amount";
import { ChoiceList, ResultSheet, SheetNote } from "@/components/game/sheet/sheet-parts";
import { useCountdown } from "@/components/game/sheet/use-countdown";
import { ActionButton, actionButtonClass } from "@/components/ui/action-button";
import { Panel } from "@/components/ui/panel";
import { Paper, Stamp } from "@/components/ui/paper";
import { Skeleton } from "@/components/ui/skeleton";

interface Job {
  id: string;
  label: string;
  levelReq: number;
  creditReward: number;
  xpReward: number;
  available: boolean;
}

interface DockState {
  jobs: Job[];
  cooldownRemaining: number;
  cooldownMinutes: number;
  level: number;
  credits: number;
}

interface JobResult {
  job: Job;
  creditGain: number;
  xpGain: number;
  newLevel: number;
  leveledUp: boolean;
}

const LOAD_FAILED = "The Docking Bay did not load. Reload the page to try again.";

async function readDock(): Promise<DockState> {
  const res = await fetch("/api/game/docking-bay");
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? LOAD_FAILED);
  return data;
}

export function DockingBayClient() {
  const [state, setState] = useState<DockState | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const [result, setResult] = useState<JobResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { left, start } = useCountdown();

  const load = useCallback(async () => {
    try {
      const data = await readDock();
      setState(data);
      start(data.cooldownRemaining * 60);
      // The best paid contract this pilot may take.
      setPicked((data.jobs.filter((job) => job.available).at(-1) ?? data.jobs[0])?.id ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : LOAD_FAILED);
    }
  }, [start]);

  useEffect(() => { void load(); }, [load]);

  async function takeJob() {
    if (!picked || isRunning) return;
    setError(null);
    setIsRunning(true);
    try {
      const res = await fetch("/api/game/docking-bay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobId: picked }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "The contract did not go through. Try again.");
        return;
      }
      setResult(data);
      await load();
    } catch {
      setError("Connection error. Reload the page to check if you were paid.");
    } finally {
      setIsRunning(false);
    }
  }

  if (!state) {
    return error
      ? <Panel><p role="alert" className="text-[16px] text-danger">{error}</p></Panel>
      : <Panel><p role="status" className="sr-only">Loading contracts</p><Skeleton className="h-72 w-full" /></Panel>;
  }

  if (result) {
    return (
      <ResultSheet
        form="Form 57"
        subject="Contract"
        title={`${result.job.label} done`}
        stamp="Paid"
        note={result.leveledUp ? `You reached level ${result.newLevel}. You have new stat points to spend.` : undefined}
        rows={[
          { label: "Credits", value: `+${whole(result.creditGain)}` },
          { label: "XP", value: `+${whole(result.xpGain)}` },
          { label: "You carry", value: whole(state.credits) },
          { label: "Next contract in", value: left > 0 ? waitText(left) : "Ready now" },
        ]}
      >
        {left === 0 ? <ActionButton variant="primary" onClick={() => setResult(null)}>Take another</ActionButton> : null}
        {result.leveledUp ? <Link href="/lobby" className={actionButtonClass({ variant: "primary" })}>Spend your points</Link> : null}
        <Link href="/bank" className={actionButtonClass()}>Put it in the bank</Link>
        <Link href="/station" className={actionButtonClass()}>Back to the Station</Link>
      </ResultSheet>
    );
  }

  const isWaiting = left > 0;
  return (
    <Paper form="Form 57" subject="Contract">
      <div className="space-y-5">
        {isWaiting ? (
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-[20px] font-semibold">Next contract in <span className="tabular-nums">{waitText(left)}</span></p>
              <p className="mt-1 text-[14px]">You can take one every {state.cooldownMinutes} minutes.</p>
            </div>
            <Stamp isGood={false}>Wait</Stamp>
          </div>
        ) : null}
        <ChoiceList
          legend="Which contract?"
          name="contract"
          value={picked}
          onChange={setPicked}
          className="grid-cols-1"
          options={state.jobs.map((job) => ({
            value: job.id,
            label: job.label,
            note: job.available ? `+${whole(job.xpReward)} XP` : `Opens at level ${job.levelReq}. You are level ${state.level}.`,
            detail: `+${whole(job.creditReward)} credits`,
            isDisabled: !job.available,
          }))}
        />
        <ActionButton variant="primary" className="w-full sm:w-64" onClick={takeJob} disabled={isWaiting || !picked} loading={isRunning} loadingLabel="One moment">
          {isWaiting ? `Ready in ${waitText(left)}` : "Take the contract"}
        </ActionButton>
        <SheetNote error={error} reason={isWaiting ? null : `You are paid at once. Then you wait ${state.cooldownMinutes} minutes for the next one.`} />
      </div>
    </Paper>
  );
}
