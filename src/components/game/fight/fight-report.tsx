import type { ReactNode } from "react";
import { formatSignedStat } from "@/components/format";
import { Paper, Stamp } from "@/components/ui/paper";
import type { BattleOutcome } from "@/lib/battle-engine";
import { lifeAfter, type FightReplay } from "@/lib/fight/replay";

export interface ReportLine { label: string; value: string }

/** What a fight with another pilot changed. */
export function fightLines(outcome: BattleOutcome): ReportLine[] {
  const credits = outcome.attackerCredits;
  return [
    ...(outcome.attackerXp > 0 ? [{ label: "XP", value: `+${outcome.attackerXp}` }] : []),
    ...(credits !== 0 ? [{ label: credits > 0 ? "Credits taken" : "Credits lost", value: `${credits > 0 ? "+" : ""}${credits}` }] : []),
    { label: "Life Force left", value: `${outcome.attackerLfAfter}` },
    { label: "Confidence", value: formatSignedStat(outcome.attackerConfDelta) },
  ];
}

interface FightReportProps {
  replay: FightReplay;
  rival: string;
  isPractice?: boolean;
  /** What changed for the player. */
  lines: readonly ReportLine[];
  /** What to do next. */
  children: ReactNode;
}

/** The form the Bureau files after every fight. */
export function FightReport({ replay, rival, isPractice = false, lines, children }: FightReportProps) {
  const isWon = replay.winner === "you";
  const end = lifeAfter(replay, replay.blows.length);
  const isTimeUp = end.you > 0 && end.rival > 0;
  return (
    <Paper form={isPractice ? "Form 9 P" : "Form 9"} subject={isPractice ? "Practice report" : "Incident report"}>
      <div className="flex items-start justify-between gap-4">
        <div>
          <h3 className="text-[18px] font-semibold leading-snug [overflow-wrap:anywhere]">{isWon ? `You beat ${rival}.` : `${atStart(rival)} beat you.`}</h3>
          {isTimeUp ? <p className="mt-1 text-[14px]">Time ran out with both of you standing. {isWon ? "You" : atStart(rival)} had more life left.</p> : null}
        </div>
        <Stamp isGood={isWon}>{isWon ? "Won" : "Lost"}</Stamp>
      </div>
      <dl className="mt-3 flex flex-wrap gap-x-8 gap-y-3">
        {lines.map(({ label, value }) => (
          <div key={label}>
            <dt className="text-[13px] text-[rgb(var(--t-paper-faint))]">{label}</dt>
            <dd className="text-[20px] font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-4 flex flex-wrap gap-2">{children}</div>
      <details className="mt-3 text-[14px]">
        <summary className="inline-flex min-h-[44px] cursor-pointer items-center underline underline-offset-2">Every blow</summary>
        <ol className="max-h-56 space-y-1 overflow-y-auto tabular-nums">
          {replay.blows.map((blow, i) => (
            <li key={i}>{i + 1}. {tell(blow, rival)}</li>
          ))}
        </ol>
      </details>
    </Paper>
  );
}

/** A callsign keeps its spelling; "your hologram" needs a capital. */
const atStart = (name: string) => (name.startsWith("your ") ? `Y${name.slice(1)}` : name);

function tell({ by, kind, damage, lifeLeft }: FightReplay["blows"][number], rival: string): string {
  const isYou = by === "you";
  if (kind === "dodge") return isYou ? `${atStart(rival)} dodged you.` : `You dodged ${rival}.`;
  const blow = `${damage}${kind === "crit" ? ", a critical hit" : ""}`;
  return isYou ? `You hit for ${blow}. ${atStart(rival)} has ${lifeLeft} left.` : `${atStart(rival)} hit for ${blow}. You have ${lifeLeft} left.`;
}
