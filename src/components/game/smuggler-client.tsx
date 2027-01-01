"use client";

import { SMUGGLER_RUNS, smugglerAverage, smugglerFine, type SmugglerRun } from "@/lib/balance";
import { useRef, useState } from "react";
import { ActionButton } from "@/components/ui/action-button";

const percent = (chance: number) => `${Math.round(chance * 100)}%`;

interface Props { motivation: number; credits: number; }

export function SmugglerClient({ motivation: initMot, credits: initCredits }: Props) {
  const [motivation, setMotivation] = useState(initMot);
  const [credits, setCredits] = useState(initCredits);
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ outcome: string; success: boolean; creditsGained: number } | null>(null);
  const [history, setHistory] = useState<{ id: number; success: boolean; credits: number }[]>([]);
  const nextHistoryId = useRef(0);

  const start = async (run: SmugglerRun) => {
    setPendingKey(run.key);
    setResult(null);
    setError(null);
    try {
      const res = await fetch("/api/game/smuggling-run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ run: run.key, fine: smugglerFine(run, credits) }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not start this run. Try again.");
        if (typeof data.credits === "number") setCredits(data.credits);
        return;
      }
      setResult(data);
      setMotivation(data.motivationLeft);
      setCredits(data.credits);
      const id = nextHistoryId.current++;
      setHistory((h) => [{ id, success: data.success, credits: data.creditsGained }, ...h.slice(0, 9)]);
    } catch {
      setError("Connection error. Reload the page to check your credits.");
    } finally {
      setPendingKey(null);
    }
  };

  return (
    <div className="space-y-3">
      <div className="rounded-md border border-slate-800 bg-[#0a0d11] p-4">
        <p className="text-[13px] text-slate-300">
          Choose a delivery. What you see is exactly what you are paid and exactly what you risk. Safer runs pay a little less for your motivation.
        </p>
        <div className="mt-3 flex gap-6 text-[11px]">
          <div><span className="text-slate-500">Credits: </span><span className="font-bold text-amber-300">{credits.toLocaleString("en-US")}</span></div>
          <div><span className="text-slate-500">Motivation: </span><span className="font-bold text-amber-300">{motivation}</span></div>
        </div>
      </div>

      {error && <p role="alert" className="rounded-md border border-red-900 bg-red-950/20 p-3 text-[13px] text-red-300">{error}</p>}

      {result && (
        <div role="status" className={`rounded-md border p-4 text-[13px] ${result.success ? "border-emerald-800 bg-emerald-950/20" : "border-red-900 bg-red-950/20"}`}>
          <p className={`font-bold ${result.success ? "text-emerald-300" : "text-red-300"}`}>
            {result.success ? "Delivered" : "Caught"}
          </p>
          <p className="mt-1 text-slate-400">{result.outcome}</p>
          <p className={`mt-1 font-mono ${result.creditsGained >= 0 ? "text-emerald-400" : "text-red-400"}`}>
            {result.creditsGained >= 0 ? "+" : ""}{result.creditsGained.toLocaleString("en-US")} credits
          </p>
        </div>
      )}

      <ul className="grid gap-3 sm:grid-cols-3">
        {SMUGGLER_RUNS.map((run) => {
          const fine = smugglerFine(run, credits);
          return (
            <li key={run.key} className="flex flex-col rounded-md border border-slate-800 bg-[#0a0d11] p-4">
              <h2 className="text-[14px] font-bold text-purple-300">{run.name}</h2>
              <p className="mt-0.5 text-[12px] text-slate-400">{run.description}</p>
              <dl className="my-3 space-y-1.5 text-[13px]">
                <Fact label="Costs" value={`${run.motivation} motivation`} />
                <Fact label="Pays" value={`${run.pay} credits`} />
                <Fact label="Chance of being caught" value={run.risk > 0 ? percent(run.risk) : "None"} />
                <Fact label="If caught" value={run.risk > 0 ? `No pay, and a fine of ${fine}` : "Cannot happen"} />
                <Fact label="On average" value={`${Math.round(smugglerAverage(run, fine))} credits`} />
              </dl>
              <ActionButton
                className="mt-auto"
                variant="primary"
                size="sm"
                block
                onClick={() => start(run)}
                disabled={pendingKey !== null || motivation < run.motivation}
                loading={pendingKey === run.key}
                loadingLabel="Delivering"
                aria-label={`Start ${run.name}`}
              >
                Start
              </ActionButton>
            </li>
          );
        })}
      </ul>

      {history.length > 0 && (
        <div className="rounded-md border border-slate-800 bg-[#0a0d11] p-4">
          <p className="text-[10px] uppercase tracking-wider text-slate-500">Run History</p>
          <div className="mt-2 space-y-1">
            {history.map((h) => (
              <div key={h.id} className="flex items-center justify-between text-[11px]">
                <span className={h.success ? "text-emerald-400" : "text-red-400"}>{h.success ? "Delivered" : "Caught"}</span>
                <span className={h.credits >= 0 ? "text-emerald-400" : "text-red-400"}>
                  {h.credits >= 0 ? "+" : ""}{h.credits.toLocaleString("en-US")}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3 border-t border-slate-800 pt-1.5">
      <dt className="shrink-0 text-slate-400">{label}</dt>
      <dd className="text-right font-semibold text-slate-200">{value}</dd>
    </div>
  );
}
