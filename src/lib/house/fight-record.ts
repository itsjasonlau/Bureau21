import { hktDayStart } from "@/lib/hkt";
import { prisma } from "@/lib/prisma";

const LAST_FIGHTS = 5;

interface FightRow {
  result: string;
  xpGained: number;
  creditsGained: number;
}

export interface FightTotals {
  fights: number;
  won: number;
  lost: number;
  drawn: number;
  xp: number;
  credits: number;
}

const countOf = (rows: readonly FightRow[], result: string) => rows.filter((row) => row.result === result).length;

export function totalFights(rows: readonly FightRow[]): FightTotals {
  return {
    fights: rows.length,
    won: countOf(rows, "win"),
    lost: countOf(rows, "loss"),
    drawn: countOf(rows, "stalemate"),
    xp: rows.reduce((sum, row) => sum + row.xpGained, 0),
    credits: rows.reduce((sum, row) => sum + row.creditsGained, 0),
  };
}

async function allTimeTotals(pilotId: string): Promise<FightTotals> {
  const [groups, sums] = await Promise.all([
    prisma.battleLog.groupBy({ by: ["result"], where: { pilotId }, _count: { result: true } }),
    prisma.battleLog.aggregate({ where: { pilotId }, _sum: { xpGained: true, creditsGained: true } }),
  ]);
  const count = (result: string) => groups.find((group) => group.result === result)?._count.result ?? 0;
  return {
    fights: groups.reduce((sum, group) => sum + group._count.result, 0),
    won: count("win"),
    lost: count("loss"),
    drawn: count("stalemate"),
    xp: sums._sum.xpGained ?? 0,
    credits: sums._sum.creditsGained ?? 0,
  };
}

/** The pilot's fights. "Today" is the Hong Kong game day. */
export async function loadFightRecord(pilotId: string, now: Date) {
  const [last, allTime, today] = await Promise.all([
    prisma.battleLog.findMany({ where: { pilotId }, orderBy: { createdAt: "desc" }, take: LAST_FIGHTS }),
    allTimeTotals(pilotId),
    prisma.battleLog.findMany({
      where: { pilotId, createdAt: { gte: hktDayStart(now) } },
      select: { result: true, xpGained: true, creditsGained: true },
    }),
  ]);
  return { last, allTime, today: totalFights(today) };
}

export type FightRecord = Awaited<ReturnType<typeof loadFightRecord>>;
