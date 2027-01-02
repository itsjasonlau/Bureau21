import Link from "next/link";
import { actionButtonClass } from "@/components/ui/action-button";
import { Panel } from "@/components/ui/panel";
import { SectionHeader } from "@/components/ui/section-header";
import { formatNumber } from "@/lib/fleet-view/format";
import type { FightRecord, FightTotals } from "@/lib/house/fight-record";

const ROWS: readonly { label: string; key: keyof FightTotals }[] = [
  { label: "Fights", key: "fights" },
  { label: "Won", key: "won" },
  { label: "Lost", key: "lost" },
  { label: "Drawn", key: "drawn" },
  { label: "XP earned", key: "xp" },
  { label: "Credits won or lost", key: "credits" },
];

const RESULTS: Record<string, { word: string; tone: string }> = {
  win: { word: "Won", tone: "text-success" },
  loss: { word: "Lost", tone: "text-danger" },
};
const DRAW = { word: "Drew", tone: "text-ink-muted" };

function RecordTable({ today, allTime }: Pick<FightRecord, "today" | "allTime">) {
  const rows = ROWS.filter(({ key }) => key !== "drawn" || allTime.drawn > 0);
  return (
    <table className="w-full text-[14px] tabular-nums">
      <thead className="text-ink-muted">
        <tr>
          <th scope="col" className="pb-2 text-left font-normal"><span className="sr-only">What</span></th>
          <th scope="col" className="pb-2 text-right font-normal">Today</th>
          <th scope="col" className="pb-2 text-right font-normal">All time</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-edge border-t border-edge">
        {rows.map(({ label, key }) => (
          <tr key={key}>
            <th scope="row" className="py-2 text-left font-normal text-ink-muted">{label}</th>
            <td className="py-2 text-right font-semibold text-ink">{formatNumber(today[key])}</td>
            <td className="py-2 text-right font-semibold text-ink">{formatNumber(allTime[key])}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function LastFights({ fights }: { fights: FightRecord["last"] }) {
  if (fights.length === 0) return <p className="text-[14px] text-ink-muted">You have not fought anyone yet.</p>;
  return (
    <ul className="divide-y divide-edge text-[14px]">
      {fights.map(({ id, result, opponentName, xpGained, roundsCount }) => {
        const { word, tone } = RESULTS[result] ?? DRAW;
        return (
          <li key={id} className="flex items-baseline justify-between gap-4 py-2.5">
            <span className="min-w-0 text-ink [overflow-wrap:anywhere]">
              <span className={`font-semibold ${tone}`}>{word}</span> against {opponentName}
            </span>
            <span className="shrink-0 text-right tabular-nums text-ink-muted">
              {formatNumber(xpGained)} XP, {roundsCount} {roundsCount === 1 ? "round" : "rounds"}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

export function FightsSection({ record }: { record: FightRecord }) {
  return (
    <Panel padding="lg">
      <SectionHeader
        title="Fights"
        className="mb-4 items-center"
        action={<Link href="/battle" className={actionButtonClass({ size: "sm" })}>Find a fight</Link>}
      />
      <div className="grid gap-x-12 gap-y-8 lg:grid-cols-2">
        <RecordTable today={record.today} allTime={record.allTime} />
        <div>
          <h3 className="mb-1 text-[16px] font-semibold text-ink">Last fights</h3>
          <LastFights fights={record.last} />
        </div>
      </div>
    </Panel>
  );
}
