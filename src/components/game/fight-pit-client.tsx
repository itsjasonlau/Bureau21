"use client";

import Link from "next/link";
import { EntryForm } from "@/components/game/fight/entry-form";
import { FightReport } from "@/components/game/fight/fight-report";
import { FightStage, type FightSide } from "@/components/game/fight/fight-stage";
import { npcFightLines, useNpcFight } from "@/components/game/fight/use-npc-fight";
import { PilotBay } from "@/components/game/pilot-bay";
import { ActionButton, actionButtonClass } from "@/components/ui/action-button";
import { FIGHT_PIT_BALANCE } from "@/lib/balance";
import { pitEntryFee, pitPurse } from "@/lib/fight-pit";
import { entryBlock, type FightPurse } from "@/lib/npc-entry";
import { npcSide } from "@/lib/npc-look";
import { displayMaxLifeForce } from "@/lib/vitals";

const count = (value: number) => value.toLocaleString("en-US");

export function FightPitClient({ you, initial }: { you: FightSide; initial: FightPurse }) {
  const { purse, result, hasLevelled, isCalling, error, fight, tell, leave } = useNpcFight("/api/game/fight-pit", initial);
  const blocked = entryBlock(purse);
  const weakest = Math.max(1, purse.level + FIGHT_PIT_BALANCE.OPPONENT_LEVEL_MIN_OFFSET);
  const strongest = purse.level + FIGHT_PIT_BALANCE.OPPONENT_LEVEL_MAX_OFFSET;

  if (result) {
    return (
      <FightStage you={you} rival={npcSide(result.opponent, result.opponentLevel)} replay={result.replay} onDone={tell}>
        <FightReport replay={result.replay} rival={result.opponent} lines={npcFightLines(result, hasLevelled)}>
          <ActionButton variant="primary" onClick={leave}>Back to the pit</ActionButton>
          {hasLevelled ? <Link href="/lobby" className={actionButtonClass()}>Spend your points</Link> : null}
        </FightReport>
      </FightStage>
    );
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <PilotBay pilot={you} label="Life Force" left={purse.lifeForce} max={displayMaxLifeForce(purse)} note="You keep the damage you take. It heals 1 every 2 minutes." />
      <div className="space-y-4">
        <EntryForm
          form="Form 30"
          subject="Pit entry"
          blocked={blocked}
          action="Enter the pit"
          isCalling={isCalling}
          onEnter={() => fight()}
          lines={[
            { label: "You fight", value: `Level ${weakest} to ${strongest}`, note: "The pit picks who" },
            { label: "Entry fee", value: `${count(pitEntryFee(purse.level))} credits`, note: "You get it back if you win" },
            { label: "Motivation", value: `${FIGHT_PIT_BALANCE.MOTIVATION_COST}`, note: `You have ${count(purse.motivation)}` },
            { label: "A win pays", value: `${count(pitPurse(weakest))} to ${count(pitPurse(strongest))} credits`, note: `And ${weakest * FIGHT_PIT_BALANCE.WIN_XP_PER_LEVEL} to ${strongest * FIGHT_PIT_BALANCE.WIN_XP_PER_LEVEL} XP` },
          ]}
        />
        {error ? <p role="alert" className="text-[14px] text-danger">{error}</p> : null}
      </div>
    </div>
  );
}
