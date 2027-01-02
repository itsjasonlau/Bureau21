"use client";

import { TECH_TREE } from "@/lib/hydroponics/config";
import { canUnlockTech } from "@/lib/hydroponics/engine";
import type { HydroponicsAction } from "@/lib/hydroponics/server-actions";
import { RESTING_RESEARCH } from "@/lib/hydroponics/not-for-sale";
import type { GardenView } from "@/lib/garden/predict";
import { Act, Sheet, money } from "./sheet";

interface LabSheetProps { view: GardenView; act: (action: HydroponicsAction) => void; onClose: () => void }

const OFFERED = TECH_TREE.filter((t) => !RESTING_RESEARCH.has(t.id));
const BRANCHES = [...new Set(OFFERED.map((t) => t.branch))];
const BRANCH_NAMES: Readonly<Record<string, string>> = { Agronomy: "Growing", Genetics: "Breeding", Logistics: "Storage and time away", Security: "Crew" };
/** The engine adds the levels of a chain together, so each line says what that step adds. */
const plain = (text: string) => text.replace(/^-(\d+%) /, "$1 less ").replace(/^\+(\d+%?) /, "$1 more ").replace("quality roll bonus", "chance of better quality");

export function LabSheet({ view, act, onClose }: LabSheetProps) {
  const { state } = view;
  return (
    <Sheet title="Plant lab" note={`${money(state.researchPoints)} research points. Every harvest adds at least one.`} onClose={onClose}>
      {BRANCHES.map((branch) => (
        <div key={branch} className="mb-4">
          <h3 className="mb-1.5 font-bold">{BRANCH_NAMES[branch] ?? branch}</h3>
          <ul className="space-y-1.5">
            {OFFERED.filter((t) => t.branch === branch).map((t) => {
              const isDone = state.techUnlocked.includes(t.id);
              const needs = t.requires && !state.techUnlocked.includes(t.requires) ? TECH_TREE.find((x) => x.id === t.requires)?.name : null;
              return (
                <li key={t.id} className={`flex items-center gap-3 rounded-2xl p-3 ${isDone ? "bg-[#d9ecd2]" : "bg-[#f4e9cf]"}`}>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold">{t.name}</p>
                    <p className="text-xs text-[#4b665b]">{plain(t.description)}{needs ? `. After ${needs}` : ""}</p>
                  </div>
                  {isDone
                    ? <span className="text-sm font-bold text-[#1e6b52]">Done</span>
                    : <Act disabled={!canUnlockTech(t.id, state.techUnlocked, state.researchPoints)} label={`Research ${t.name} for ${t.rpCost} points`} onClick={() => act({ action: "unlockTech", techId: t.id })}>{t.rpCost} pts</Act>}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </Sheet>
  );
}
