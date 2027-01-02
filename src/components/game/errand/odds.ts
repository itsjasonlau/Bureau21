import { FISHING_BALANCE, type WeightedOutcome } from "@/lib/balance";
import { adjustCatchRoll } from "@/lib/course-effects";

export type Catch = (typeof FISHING_BALANCE.CATCHES)[number];
export interface CatchOdds { name: Catch["name"]; credits: number; chance: number }

/** The real chance of every catch for a pilot with these Void Fishing points. */
export function catchOdds(points: number): CatchOdds[] {
  const scale = adjustCatchRoll(1, points);
  const edge = (rollBelow: number) => Math.min(1, rollBelow / scale);
  const table: readonly Catch[] = FISHING_BALANCE.CATCHES;
  return table.map(({ name, credits, chance }, i) => {
    const before = table.slice(0, i).reduce((sum, row) => sum + row.chance, 0);
    // The last row takes whatever is left, as pickWeighted does.
    const upTo = i === table.length - 1 ? 1 : edge(before + chance);
    return { name, credits, chance: upTo - edge(before) };
  });
}

export const chanceText = ({ chance }: WeightedOutcome) => `${Math.round(chance * 100)}%`;
