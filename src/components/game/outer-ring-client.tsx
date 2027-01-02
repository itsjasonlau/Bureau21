"use client";

import { useState } from "react";
import Link from "next/link";
import { EntryForm } from "@/components/game/fight/entry-form";
import { FightReport } from "@/components/game/fight/fight-report";
import { FightStage, type FightSide } from "@/components/game/fight/fight-stage";
import { npcFightLines, useNpcFight } from "@/components/game/fight/use-npc-fight";
import { ActionButton, actionButtonClass } from "@/components/ui/action-button";
import { Paper, Stamp } from "@/components/ui/paper";
import { FIGHT_PIT_BALANCE } from "@/lib/balance";
import { pitEntryFee } from "@/lib/fight-pit";
import { entryBlock, type FightPurse } from "@/lib/npc-entry";
import { npcSide } from "@/lib/npc-look";
import { OUTER_RING_TARGETS, OUTER_RING_UNLOCK_LEVEL, outerRingPayout, type OuterRingTarget } from "@/lib/outer-ring";

interface Props { you: FightSide; initial: FightPurse; hasGodCard: boolean }

const count = (value: number) => value.toLocaleString("en-US");

export function OuterRingClient({ you, initial, hasGodCard }: Props) {
  const { purse, result, hasLevelled, isCalling, isTold, error, fight, tell, leave } = useNpcFight("/api/game/outer-ring", initial);
  const [slug, setSlug] = useState(OUTER_RING_TARGETS[0].slug);
  const target = OUTER_RING_TARGETS.find((t) => t.slug === slug) ?? OUTER_RING_TARGETS[0];
  const isOpen = (t: OuterRingTarget) => hasGodCard || purse.level >= t.levelReq;
  // While a fight is on screen the rival stays as it was, even if the player has just gained a level.
  const rivalLevel = result?.opponentLevel ?? purse.level + target.levelOffset;
  const payout = outerRingPayout(rivalLevel);

  if (!isOpen(OUTER_RING_TARGETS[0])) return <Closed level={purse.level} />;

  return (
    <div className="space-y-4">
      <FightStage you={you} rival={npcSide(target.name, rivalLevel)} replay={result?.replay ?? null} isCalling={isCalling} onDone={tell}>
        {result ? (
          <FightReport replay={result.replay} rival={result.opponent} lines={npcFightLines(result, hasLevelled)}>
            <ActionButton variant="primary" onClick={leave}>Pick the next fight</ActionButton>
            {hasLevelled ? <Link href="/lobby" className={actionButtonClass()}>Spend your points</Link> : null}
          </FightReport>
        ) : null}
      </FightStage>

      {result || isCalling || !isTold ? null : (
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <fieldset>
            <legend className="text-[18px] font-semibold text-ink">Who do you want to fight?</legend>
            <div className="mt-3 space-y-2">
              {OUTER_RING_TARGETS.map((t) => (
                <TargetChoice key={t.slug} target={t} level={purse.level + t.levelOffset} isOpen={isOpen(t)} isPicked={t.slug === slug} onPick={() => setSlug(t.slug)} />
              ))}
            </div>
          </fieldset>
          <EntryForm
            form="Form 41"
            subject="Outer Ring entry"
            blocked={entryBlock(purse)}
            action={`Fight ${target.name}`}
            isCalling={isCalling}
            onEnter={() => fight({ targetSlug: target.slug })}
            lines={[
              { label: "Entry fee", value: `${count(pitEntryFee(purse.level))} credits`, note: `You get it back if you win. You carry ${count(purse.credits)}` },
              { label: "Motivation", value: `${FIGHT_PIT_BALANCE.MOTIVATION_COST}`, note: `You have ${count(purse.motivation)}` },
              { label: "Your Life Force", value: `${purse.lifeForce}`, note: "You keep the damage you take" },
              { label: "A win pays", value: `${count(payout.purse)} credits`, note: `And ${count(payout.winXp)} XP` },
            ]}
          />
        </div>
      )}
      {error ? <p role="alert" className="text-[14px] text-danger">{error}</p> : null}
    </div>
  );
}

interface TargetChoiceProps { target: OuterRingTarget; level: number; isOpen: boolean; isPicked: boolean; onPick: () => void }

function TargetChoice({ target, level, isOpen, isPicked, onPick }: TargetChoiceProps) {
  return (
    <label className="flex min-h-[64px] items-center justify-between gap-4 rounded-control border border-edge px-4 py-3 text-ink has-[:checked]:border-accent has-[:checked]:bg-accent/10 has-[:enabled]:cursor-pointer has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent">
      <input type="radio" name="target" value={target.slug} checked={isPicked} disabled={!isOpen} onChange={onPick} className="sr-only" />
      <span className="text-[16px] font-semibold">{target.name}</span>
      <span className="text-right text-[14px] text-ink-muted">{isOpen ? `Level ${level}` : `Opens at level ${target.levelReq}`}</span>
    </label>
  );
}

function Closed({ level }: { level: number }) {
  return (
    <Paper form="Form 41" subject="Outer Ring entry">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-[18px] font-semibold">You need to be level {OUTER_RING_UNLOCK_LEVEL} to fight here.</h2>
          <p className="mt-1 text-[14px]">You are level {level}. Fights in the Fight Pit and the simulator give XP.</p>
        </div>
        <Stamp isGood={false}>Declined</Stamp>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Link href="/primaris/fight-pit" className={actionButtonClass({ variant: "primary" })}>Go to the Fight Pit</Link>
        <Link href="/battle/simulator" className={actionButtonClass()}>Open the simulator</Link>
      </div>
    </Paper>
  );
}
