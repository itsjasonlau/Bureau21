import type { BattleReportView, ShipCounts, Side } from "@/lib/fleet/types";
import { tonsOf } from "@/lib/fleet/rules";

export interface SideSummary {
  name: string;
  before: ShipCounts;
  lost: ShipCounts;
  tonsBefore: number;
  tonsLost: number;
  /** Tons left after each round. */
  rounds: number[];
}

export interface ReportSummary {
  won: boolean;
  headline: string;
  you: SideSummary;
  them: SideSummary;
  fought: boolean;
  /** The other side flies pirate ships. */
  againstPirates: boolean;
}

function summarizeSide(report: BattleReportView, side: Side): SideSummary {
  const isAttacker = side === "attacker";
  const before = isAttacker ? report.attackerBefore : report.defenderBefore;
  const lost = isAttacker ? report.attackerLost : report.defenderLost;
  return {
    name: isAttacker ? report.attackerName : report.defenderName,
    before,
    lost,
    tonsBefore: tonsOf(before),
    tonsLost: tonsOf(lost),
    rounds: report.rounds.map((round) => (isAttacker ? round.attackerTons : round.defenderTons)),
  };
}

function headlineFor(report: BattleReportView, won: boolean): string {
  if (report.kind === "raid") return won ? "Raid won" : "Raid lost";
  if (report.isPirateAttack) return won ? `You held off pirates at ${report.place}` : `Pirates took back ${report.place}`;
  if (report.you === "attacker") return won ? `You took ${report.place}` : `${report.place} held against you`;
  return won ? `You held ${report.place}` : `You lost ${report.place}`;
}

/** What the server calls pirates holding a place. */
const PIRATES = "Pirates";

/** A report from the viewer's side. */
export function summarizeReport(report: BattleReportView): ReportSummary {
  const won = report.winner === report.you;
  const them = summarizeSide(report, report.you === "attacker" ? "defender" : "attacker");
  return {
    won,
    headline: headlineFor(report, won),
    you: summarizeSide(report, report.you),
    them,
    againstPirates: report.kind === "raid" || report.isPirateAttack === true || them.name === PIRATES,
    fought: report.rounds.length > 0,
  };
}
