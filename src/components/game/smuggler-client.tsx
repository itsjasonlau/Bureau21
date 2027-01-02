"use client";

import { useState } from "react";
import { SheetNotes } from "@/components/game/errand/errand-sheet";
import { count, plus, postErrand } from "@/components/game/errand/post";
import { Lines, Receipt, resultId, type ReceiptData } from "@/components/game/errand/receipt";
import type { MotivationSeed } from "@/components/game/errand/regen";
import { useMotivation } from "@/components/game/errand/use-motivation";
import { ActionButton } from "@/components/ui/action-button";
import { Panel } from "@/components/ui/panel";
import { Paper } from "@/components/ui/paper";
import { SMUGGLER_RUNS, smugglerAverage, smugglerFine, type SmugglerRun } from "@/lib/balance";

const percent = (chance: number) => `${Math.round(chance * 100)}%`;
const HISTORY_MAX = 10;

interface Props { motivation: MotivationSeed; credits: number; serverNow: number }

interface Delivery { success: boolean; creditsGained: number; credits: number; motivationLeft: number }

interface Past { id: number; name: string; success: boolean; credits: number }

const toReceipt = (run: SmugglerRun, { success, creditsGained, credits, motivationLeft }: Delivery): ReceiptData => ({
  id: resultId(),
  title: run.name,
  note: success ? undefined : "Station security stopped you.",
  stamp: success ? "Delivered" : "Caught",
  isGood: success,
  lines: [
    { label: success ? "Pay" : "Fine", value: `${creditsGained === 0 ? "0" : plus(creditsGained)} credits` },
    { label: "Your credits", value: count(credits) },
    { label: "Motivation left", value: motivationLeft },
  ],
});

export function SmugglerClient({ motivation: firstMotivation, credits: firstCredits, serverNow }: Props) {
  const motivation = useMotivation(firstMotivation, serverNow);
  const [credits, setCredits] = useState(firstCredits);
  const [pickedKey, setPickedKey] = useState<SmugglerRun["key"]>(SMUGGLER_RUNS[0].key);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<ReceiptData | null>(null);
  const [history, setHistory] = useState<readonly Past[]>([]);

  const run = SMUGGLER_RUNS.find(({ key }) => key === pickedKey) ?? SMUGGLER_RUNS[0];
  const fine = smugglerFine(run, credits);

  function pick(key: SmugglerRun["key"]) {
    setPickedKey(key);
    setReceipt(null);
    setError(null);
  }

  async function start() {
    setIsBusy(true);
    setError(null);
    const reply = await postErrand<Delivery>("/api/game/smuggling-run", { run: run.key, fine });
    setIsBusy(false);
    if (!reply.ok) {
      setReceipt(null);
      setError(reply.error);
      if (typeof reply.data?.credits === "number") setCredits(reply.data.credits);
      return;
    }
    const { data } = reply;
    const result = toReceipt(run, data);
    setReceipt(result);
    motivation.settle(data.motivationLeft);
    setCredits(data.credits);
    setHistory((past) => [{ id: result.id, name: run.name, success: data.success, credits: data.creditsGained }, ...past].slice(0, HISTORY_MAX));
  }

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:grid-rows-[auto_1fr]">
      <RunPicker pickedKey={pickedKey} isLocked={isBusy} onPick={pick} />
      <Paper form="Form 0" subject="Delivery order" className="lg:row-span-2">
        <div role="status">{receipt ? <Receipt {...receipt} /> : null}</div>
        {receipt ? null : (
          <>
            <h2 className="text-[20px] font-semibold leading-snug">{run.name}</h2>
            <p className="mt-1 text-[14px]">{run.description}</p>
            <Lines
              className="mt-4"
              rows={[
                { label: "Takes", value: `${run.motivation} motivation` },
                { label: "You have", value: `${motivation.have} motivation` },
                { label: "Pays", value: `${count(run.pay)} credits` },
                { label: "If you are caught", value: run.risk > 0 ? `No pay, and a fine of ${count(fine)}` : "That never happens" },
                ...(run.risk > 0 ? [{ label: "Average over many runs", value: `${count(Math.round(smugglerAverage(run, fine)))} credits` }] : []),
              ]}
            />
          </>
        )}
        <ActionButton variant="primary" className="mt-4 w-full sm:w-auto sm:min-w-[13rem]" onClick={start} disabled={motivation.shortage(run.motivation) !== null} loading={isBusy} loadingLabel="Delivering">
          {receipt ? "Run it again" : "Start the delivery"}
        </ActionButton>
        {receipt && run.risk > 0 ? <p className="mt-3 text-[14px]">If you are caught next time, the fine is {count(fine)} credits.</p> : null}
        <SheetNotes blocked={isBusy ? null : motivation.shortage(run.motivation)} error={error} />
      </Paper>
      {history.length > 1 ? <History past={history} /> : null}
    </div>
  );
}

function RunPicker({ pickedKey, isLocked, onPick }: { pickedKey: string; isLocked: boolean; onPick: (key: SmugglerRun["key"]) => void }) {
  return (
    <Panel>
      <fieldset disabled={isLocked}>
        <legend className="text-[18px] font-semibold text-ink">Pick a delivery</legend>
        <div className="mt-3 space-y-2">
          {SMUGGLER_RUNS.map((run) => (
            <label key={run.key} className="flex min-h-[64px] cursor-pointer items-center justify-between gap-4 rounded-control border border-edge px-4 py-3 has-[:checked]:border-accent has-[:checked]:bg-accent/10 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent">
              <input type="radio" name="run" value={run.key} checked={run.key === pickedKey} onChange={() => onPick(run.key)} className="sr-only" />
              <span className="min-w-0">
                <span className="block text-[16px] font-semibold text-ink">{run.name}</span>
                <span className="block text-[14px] text-ink-muted">{run.risk > 0 ? `Caught ${percent(run.risk)} of the time` : "Never caught"}</span>
              </span>
              <span className="shrink-0 text-right">
                <span className="block text-[18px] font-semibold tabular-nums text-ink">{count(run.pay)} credits</span>
                <span className="block text-[14px] tabular-nums text-ink-muted">{run.motivation} motivation</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
    </Panel>
  );
}

function History({ past }: { past: readonly Past[] }) {
  const total = past.reduce((sum, { credits }) => sum + credits, 0);
  return (
    <Panel>
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="text-[18px] font-semibold text-ink">Your last {past.length} runs</h2>
        <p className="text-[18px] font-semibold tabular-nums text-ink">{plus(total)}</p>
      </div>
      <ul className="mt-2 divide-y divide-edge text-[14px]">
        {past.map(({ id, name, success, credits }) => (
          <li key={id} className="flex items-baseline justify-between gap-4 py-2">
            <span className="text-ink-muted">{name}, {success ? "delivered" : "caught"}</span>
            <span className={`font-semibold tabular-nums ${success ? "text-success" : "text-danger"}`}>{plus(credits)}</span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
