"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { ReportLine } from "@/components/game/fight/fight-report";
import { formatSignedStat } from "@/components/format";
import { useRefreshWhile } from "@/components/use-refresh-while";
import { entryBlock, type FightPurse } from "@/lib/npc-entry";
import type { NpcFightResult } from "@/lib/npc-fight";

/** A fight against a computer pilot. What the player has changes only once the fight has been shown. */
export function useNpcFight(url: string, initial: FightPurse) {
  const router = useRouter();
  /** What the last fight left, until the page brings newer numbers. */
  const [after, setAfter] = useState<{ since: FightPurse; purse: FightPurse } | null>(null);
  const purse = after?.since === initial ? after.purse : initial;
  const [result, setResult] = useState<NpcFightResult | null>(null);
  const [levelBefore, setLevelBefore] = useState(initial.level);
  const [isCalling, setIsCalling] = useState(false);
  const [isTold, setIsTold] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useRefreshWhile(entryBlock(purse) !== null && result === null && !isCalling);

  async function fight(body?: object) {
    if (isCalling || !isTold) return;
    setIsCalling(true);
    setError(null);
    setResult(null);
    setLevelBefore(purse.level);
    try {
      const res = await fetch(url, {
        method: "POST",
        ...(body ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "The fight did not start.");
        return;
      }
      setIsTold(false);
      setResult(data);
    } catch {
      setError("Connection error. Try again.");
    } finally {
      setIsCalling(false);
    }
  }

  function tell() {
    setIsTold(true);
    if (!result) return;
    setAfter({ since: initial, purse: { credits: result.credits, lifeForce: result.lfRemaining, motivation: result.motivationLeft, level: result.level } });
    router.refresh();
  }

  function leave() {
    setResult(null);
    setError(null);
  }

  return { purse, result, hasLevelled: result !== null && result.level > levelBefore, isCalling, isTold, error, fight, tell, leave };
}

export function npcFightLines(result: NpcFightResult, hasLevelled: boolean): ReportLine[] {
  return [
    { label: result.netCredits < 0 ? "Fee lost" : "Credits won", value: formatSignedStat(result.netCredits) },
    { label: "XP", value: `+${result.xpReward}` },
    ...(hasLevelled ? [{ label: "New level", value: `${result.level}` }] : []),
    { label: "Life Force left", value: `${result.lfRemaining}` },
    { label: "Your chance was", value: `${result.winChance}%` },
  ];
}
