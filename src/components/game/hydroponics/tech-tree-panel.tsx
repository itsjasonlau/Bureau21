"use client";

import { countOf } from "@/components/game/sheet/amount";
import { ActionButton } from "@/components/ui/action-button";
import { RP_BONUS_LEGENDARY, RP_BONUS_PREMIUM, RP_PER_HARVEST, TECH_TREE } from "@/lib/hydroponics/config";
import { canUnlockTech } from "@/lib/hydroponics/engine";
import { RESTING_RESEARCH } from "@/lib/hydroponics/not-for-sale";
import type { HydroponicsGameState } from "@/lib/hydroponics/types";
import { FarmRow } from "./farm-parts";
import { researchGain } from "./farm-text";

interface Props {
  state: HydroponicsGameState;
  isBusy: (key: string) => boolean;
  onUnlock: (techId: string) => void;
}

const BRANCH_NAMES: Readonly<Record<string, string>> = { Agronomy: "Growing", Genetics: "Grades and seeds", Logistics: "Storage", Security: "Staff" };
const GOOD = RP_PER_HARVEST + RP_BONUS_PREMIUM;

export function TechTreePanel({ state, isBusy, onUnlock }: Props) {
  const done = new Set(state.techUnlocked);
  // Research that does nothing is only shown to those who already have it.
  const offered = TECH_TREE.filter((tech) => !RESTING_RESEARCH.has(tech.id) || done.has(tech.id));
  const branches = [...new Set(offered.map((tech) => tech.branch))];

  return (
    <>
      <h2 className="text-[18px] font-semibold text-ink">You have {countOf(state.researchPoints, "research point")}</h2>
      <p className="mt-1 text-[14px] text-ink-muted">Every harvest gives {countOf(RP_PER_HARVEST, "point")}. Premium and Boutique give {GOOD}, Legendary gives {GOOD + RP_BONUS_LEGENDARY}.</p>
      {branches.map((branch) => (
        <div key={branch} className="mt-5 border-t border-edge pt-4">
          <h3 className="text-[16px] font-semibold text-ink">{BRANCH_NAMES[branch] ?? branch}</h3>
          <ul className="divide-y divide-edge">
            {offered.filter((tech) => tech.branch === branch).map((tech) => {
              const needs = tech.requires && !done.has(tech.requires) ? TECH_TREE.find((other) => other.id === tech.requires)?.name : null;
              const canStart = canUnlockTech(tech.id, state.techUnlocked, state.researchPoints);
              return (
                <FarmRow key={tech.id} title={tech.name} action={done.has(tech.id) ? <p className="text-[16px] font-semibold text-success">Done</p> : (
                  <ActionButton block onClick={() => onUnlock(tech.id)} disabled={!canStart} loading={isBusy(`research:${tech.id}`)} aria-label={`${tech.name}: ${needs ? `needs ${needs} first` : canStart ? `research for ${tech.rpCost} points` : `needs ${tech.rpCost} points`}`}>
                    {canStart ? `Research for ${countOf(tech.rpCost, "point")}` : needs ? `After ${needs}` : `Needs ${countOf(tech.rpCost, "point")}`}
                  </ActionButton>
                )}>
                  {RESTING_RESEARCH.has(tech.id) ? "Does nothing right now." : `${researchGain(tech)}.`}{needs ? ` Comes after ${needs}.` : ""}
                </FarmRow>
              );
            })}
          </ul>
        </div>
      ))}
    </>
  );
}
