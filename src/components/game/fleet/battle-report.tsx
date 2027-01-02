import { Disclosure } from "@/components/game/fleet/disclosure";
import { ShipBadge } from "@/components/game/fleet/art";
import { SHIPS } from "@/lib/fleet/config";
import { SHIP_KEYS, type BattleReportView } from "@/lib/fleet/types";
import { formatNumber, formatTons } from "@/lib/fleet-view/format";
import { summarizeReport, type ReportSummary, type SideSummary } from "@/lib/fleet-view/report";

function SideBar({ side, label, scale }: { side: SideSummary; label: string; scale: number }) {
  const left = side.tonsBefore - side.tonsLost;
  const width = scale > 0 ? (side.tonsBefore / scale) * 100 : 0;
  const keptShare = side.tonsBefore > 0 ? (left / side.tonsBefore) * 100 : 0;
  return (
    <div>
      <p className="flex items-baseline justify-between gap-3 text-[13px]">
        <span className="min-w-0 break-words font-semibold text-ink">{label}</span>
        <span className={`shrink-0 font-semibold tabular-nums ${side.tonsLost > 0 ? "text-danger" : "text-ink-muted"}`}>
          {side.tonsLost > 0 ? `Lost ${formatTons(side.tonsLost)}` : "Lost nothing"}
        </span>
      </p>
      <div aria-hidden="true" className="mt-1.5 flex h-5 gap-0.5" style={{ width: `${width}%`, minWidth: "6px" }}>
        <div className="h-full rounded-sm bg-ink-muted" style={{ width: `${keptShare}%` }} />
        {side.tonsLost > 0 ? <div className="fleet-lost h-full flex-1 rounded-sm border border-danger" /> : null}
      </div>
      <p className="mt-1 text-[12px] tabular-nums text-ink-muted">
        {formatTons(left)} left of {formatTons(side.tonsBefore)}
      </p>
    </div>
  );
}

function LossCell({ before, lost }: { before: number; lost: number }) {
  if (before === 0) return <td className="px-2 py-2 text-right text-ink-faint">none</td>;
  return (
    <td className="px-2 py-2 text-right tabular-nums">
      <span className={lost > 0 ? "font-semibold text-danger" : "text-ink"}>{formatNumber(lost)}</span>
      <span className="text-ink-muted"> of {formatNumber(before)}</span>
    </td>
  );
}

function LossTable({ you, them }: Pick<ReportSummary, "you" | "them">) {
  return (
    <table className="w-full text-[13px]">
      <caption className="sr-only">Ships lost by each side</caption>
      <thead>
        <tr className="border-b border-edge text-[12px] text-ink-muted">
          <th scope="col" className="py-2 pr-2 text-left font-medium">Ships lost</th>
          <th scope="col" className="px-2 py-2 text-right font-medium">You</th>
          <th scope="col" className="px-2 py-2 text-right font-medium">Enemy</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-edge">
        {SHIP_KEYS.filter((key) => you.before[key] + them.before[key] > 0).map((key) => (
          <tr key={key}>
            <th scope="row" className="py-2 pr-2 text-left font-medium text-ink">
              <span className="flex items-center gap-2">
                <ShipBadge ship={key} className="h-8 w-8" />
                {SHIPS[key].name}
              </span>
            </th>
            <LossCell before={you.before[key]} lost={you.lost[key]} />
            <LossCell before={them.before[key]} lost={them.lost[key]} />
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function RoundList({ you, them }: Pick<ReportSummary, "you" | "them">) {
  return (
    <Disclosure label="Round by round">
      <table className="w-full text-[13px] tabular-nums">
        <caption className="sr-only">Tons left after each round</caption>
        <thead>
          <tr className="text-[12px] text-ink-muted">
            <th scope="col" className="py-1.5 text-left font-medium">Round</th>
            <th scope="col" className="py-1.5 text-right font-medium">Your tons left</th>
            <th scope="col" className="py-1.5 text-right font-medium">Enemy tons left</th>
          </tr>
        </thead>
        <tbody>
          {you.rounds.map((tons, index) => (
            <tr key={index} className="border-t border-edge">
              <th scope="row" className="py-1.5 text-left font-medium text-ink-muted">{index + 1}</th>
              <td className="py-1.5 text-right text-ink">{formatNumber(tons)}</td>
              <td className="py-1.5 text-right text-ink">{formatNumber(them.rounds[index])}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Disclosure>
  );
}

function GainRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4 py-2">
      <dt className="text-ink-muted">{label}</dt>
      <dd className="text-right font-semibold tabular-nums text-ink">{value}</dd>
    </div>
  );
}

function Gains({ report }: { report: BattleReportView }) {
  const reward = [
    report.creditsGained > 0 ? `${formatNumber(report.creditsGained)} credits` : null,
    report.oreGained > 0 ? `${formatNumber(report.oreGained)} ore` : null,
    report.alloyGained ? `${formatNumber(report.alloyGained)} alloy` : null,
  ].filter(Boolean);
  if (reward.length === 0 && report.alloyRecovered === 0) {
    return <p className="text-[13px] text-ink-muted">You brought nothing back.</p>;
  }
  return (
    <dl className="divide-y divide-edge border-y border-edge text-[13px]">
      {reward.length > 0 ? <GainRow label="Reward" value={reward.join(", ")} /> : null}
      {report.alloyRecovered > 0 ? <GainRow label="Recovered from wrecks" value={`${formatNumber(report.alloyRecovered)} alloy`} /> : null}
    </dl>
  );
}

/** One battle from the player's side. The headline is the dialog title. */
export function BattleReport({ report }: { report: BattleReportView }) {
  const summary = summarizeReport(report);
  const { you, them } = summary;
  const scale = Math.max(you.tonsBefore, them.tonsBefore);
  if (!summary.fought) {
    return (
      <div className="mt-4 space-y-3">
        <p className="text-sm leading-relaxed text-ink-muted">
          {report.you === "attacker" ? "Nobody was guarding it, so there was no fight." : "No ships were guarding it, so there was no fight."}
        </p>
        <Gains report={report} />
      </div>
    );
  }
  return (
    <div className="mt-4 space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 sm:gap-8">
        <SideBar side={you} label="You" scale={scale} />
        <SideBar side={them} label={report.kind === "raid" ? report.place : them.name} scale={scale} />
      </div>
      <LossTable you={you} them={them} />
      <Gains report={report} />
      <RoundList you={you} them={them} />
    </div>
  );
}
