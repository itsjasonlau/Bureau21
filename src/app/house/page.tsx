import { DAILY_CONTRACT_TITLE_PREFIX } from "@/lib/daily-contracts";
import { authOptions } from "@/auth";
import { TopBar } from "@/components/layout/top-bar";
import { PilotHero } from "@/components/game/pilot/pilot-hero";
import { formatStat } from "@/components/format";
import { HerbUseButton } from "@/components/game/herb-use-button";
import { StatAllocator } from "@/components/game/stat-allocator";
import { Panel } from "@/components/ui/panel";
import { SectionHeader } from "@/components/ui/section-header";
import { StatList } from "@/components/ui/stat-list";
import { LoadoutList } from "@/components/game/gear/loadout-list";
import { wornBy } from "@/lib/wardrobe/outfit";
import { actionButtonClass } from "@/components/ui/action-button";
import { loadPilotForPlay } from "@/lib/pilot-sync";
import { calculateATK, calculateDEF, xpForLevel, GAME_CONSTANTS, getConfidenceCap, getCombatBonuses, hpPerPoint, calculateMotivationRegen } from "@/lib/constants";
import { hktDayStart } from "@/lib/hkt";
import { displayMaxLifeForce } from "@/lib/vitals";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import Link from "next/link";
import { redirect } from "next/navigation";

/** Sovereigns keep their violet identity; the light theme gets a darker shade so it stays readable on white. */
const SOVEREIGN_TEXT = "text-purple-300 [[data-theme=light]_&]:text-purple-700";

const BAR_FILL: Record<string, string> = {
  emerald: "bg-success",
  amber: "bg-warning",
  red: "bg-danger",
  cyan: "bg-accent",
};

const SMALL_LINK = actionButtonClass({ variant: "secondary", size: "sm" });

function StatBar({
  label,
  value,
  max,
  color = "cyan",
}: {
  label: string;
  value: number;
  max: number;
  color?: string;
}) {
  const pct = Math.min(100, Math.round((value / max) * 100));
  const barColor = BAR_FILL[color] ?? BAR_FILL.cyan;
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-[14px]">
        <span className="text-ink-muted">{label}</span>
        <span className="font-mono tabular-nums text-ink">
          {value} / {max}
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-surface-sunken ring-1 ring-inset ring-edge">
        <div
          className={`h-2 rounded-full ${barColor} motion-safe:transition-all`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export default async function HousePage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");

  const pilot = await loadPilotForPlay(session.user.id, session.user.name, { inventory: true });

  const { weaponBonus, armorBonus } = getCombatBonuses(pilot.inventory);
  const atk = calculateATK(pilot.strength, pilot.atkSplit, weaponBonus);
  const def = calculateDEF(pilot.strength, pilot.atkSplit, armorBonus);
  const maxXp = xpForLevel(pilot.level);
  const maxLF = displayMaxLifeForce(pilot);
  const currentMotivation = calculateMotivationRegen(pilot.lastMotivationAt, pilot.motivation, GAME_CONSTANTS.MOTIVATION_CAP_FREE);
  const currentHpPerPoint = hpPerPoint(pilot.level);

  const missions = await prisma.mission.findMany({
    where: { pilotId: pilot.id, NOT: { title: { startsWith: DAILY_CONTRACT_TITLE_PREFIX } } },
  });

  // Parallel: recent logs, aggregate stats, and daily stats all at once
  // "Today" is the HKT game day, not the server's local midnight.
  const todayStart = hktDayStart(new Date());

  const [battleLogs, battleAgg, totalXpAgg, totalCreditsAgg, dailyLogs] = await Promise.all([
    prisma.battleLog.findMany({
      where: { pilotId: pilot.id },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
    prisma.battleLog.groupBy({
      by: ["result"],
      where: { pilotId: pilot.id },
      _count: { result: true },
    }),
    prisma.battleLog.aggregate({
      where: { pilotId: pilot.id },
      _sum: { xpGained: true },
    }),
    prisma.battleLog.aggregate({
      where: { pilotId: pilot.id },
      _sum: { creditsGained: true },
    }),
    prisma.battleLog.findMany({
      where: { pilotId: pilot.id, createdAt: { gte: todayStart } },
      select: { result: true, xpGained: true, creditsGained: true },
    }),
  ]);

  // Extract aggregated battle stats
  const totalWins = battleAgg.find((g) => g.result === "win")?._count.result ?? 0;
  const totalLosses = battleAgg.find((g) => g.result === "loss")?._count.result ?? 0;
  const totalStalemates = battleAgg.find((g) => g.result === "stalemate")?._count.result ?? 0;
  const totalBattles = battleAgg.reduce((s, g) => s + g._count.result, 0);
  const totalXpEarned = totalXpAgg._sum.xpGained ?? 0;
  const totalCreditsEarned = totalCreditsAgg._sum.creditsGained ?? 0;

  // Today's battle stats
  const dailyWins = dailyLogs.filter((l) => l.result === "win").length;
  const dailyLosses = dailyLogs.filter((l) => l.result === "loss").length;
  const dailyXp = dailyLogs.reduce((s, l) => s + l.xpGained, 0);
  const dailyCredits = dailyLogs.reduce((s, l) => s + l.creditsGained, 0);

  const currentTime = new Date();
  const accountAgeDays = Math.floor(
    (currentTime.getTime() - new Date(pilot.createdAt).getTime()) / (1000 * 60 * 60 * 24)
  );

  const record: [string, number, number][] = [
    ["Fights", dailyLogs.length, totalBattles],
    ["Won", dailyWins, totalWins],
    ["Lost", dailyLosses, totalLosses],
    ["Drawn", dailyLogs.length - dailyWins - dailyLosses, totalStalemates],
    ["XP earned", dailyXp, totalXpEarned],
    ["Credits earned", dailyCredits, totalCreditsEarned],
  ];

  return (
    <>
      <TopBar session={session} pilot={pilot} />
      <main className="min-h-screen px-3 py-5 sm:px-6">
        <div className="mx-auto max-w-6xl space-y-5">
          <h1 className="font-display text-2xl uppercase tracking-[0.04em] text-ink sm:text-3xl">Character Sheet</h1>

          <PilotHero
            slug={pilot.characterSlug}
            callsign={pilot.callsign}
            worn={wornBy(pilot.inventory)}
            facts={[
              { label: "Level", value: pilot.level },
              { label: "ATK", value: atk },
              { label: "DEF", value: def },
              { label: "Kills", value: pilot.kills },
              { label: "Bounty", value: `${pilot.bounty.toLocaleString("en-US")} credits` },
              { label: "On the station for", value: `${accountAgeDays} ${accountAgeDays === 1 ? "day" : "days"}` },
            ]}
          >
            <div className="mt-5 border-t border-edge pt-4">
              <h2 className="mb-3 text-[14px] font-semibold text-ink">Wearing</h2>
              <LoadoutList items={pilot.inventory} />
              <div className="mt-4 flex flex-wrap gap-2">
                <Link href="/inventory" className={actionButtonClass({ variant: "primary", size: "sm" })}>Change gear</Link>
                <Link href="/primaris/tattoo-parlor" className={SMALL_LINK}>Change look</Link>
              </div>
            </div>
          </PilotHero>

          {pilot.unspentPoints > 0 && (
            <StatAllocator
              unspentPoints={pilot.unspentPoints}
              level={pilot.level}
              hpPerPoint={currentHpPerPoint}
              confidenceCap={getConfidenceCap(pilot.characterSlug)}
            />
          )}

          <div className="grid items-start gap-5 lg:grid-cols-2">
            <div className="min-w-0 space-y-5">
              <Panel>
                <SectionHeader title="Condition" className="mb-3" />
                <div className="space-y-4">
                  <StatBar label="Life Force" value={pilot.lifeForce} max={maxLF} color="emerald" />
                  <StatBar label="Motivation" value={currentMotivation} max={GAME_CONSTANTS.MOTIVATION_CAP_FREE} color="amber" />
                  <StatBar label={`XP to level ${pilot.level + 1}`} value={pilot.xp} max={maxXp} color="cyan" />
                </div>
              </Panel>

              <HerbUseButton initialHerbs={pilot.herbs ?? 0} initialLf={pilot.lifeForce} maxLf={maxLF} />

              <Panel>
                <SectionHeader title="In a fight" className="mb-2" action={<Link href="/gym" className={SMALL_LINK}>Train</Link>} />
                <StatList
                  rows={[
                    { label: "Strength", value: pilot.strength.toFixed(2) },
                    { label: "Speed", value: pilot.speed.toFixed(2) },
                    { label: "Endurance", value: pilot.endurance.toFixed(2) },
                    { label: "Confidence", value: `${formatStat(pilot.confidence)} of ${getConfidenceCap(pilot.characterSlug)}` },
                    { label: "Panic", value: pilot.panic.toFixed(2) },
                    { label: "Strength put into attack", value: `${pilot.atkSplit}%` },
                    { label: "Can be attacked every", value: `${Math.max(GAME_CONSTANTS.PVP_MIN_DEFENDER_COOLDOWN_MINUTES, pilot.battleCooldown)} min` },
                    { label: "Gym streak", value: `${pilot.gymStreak} ${pilot.gymStreak === 1 ? "day" : "days"}` },
                  ]}
                />
              </Panel>

              <Panel>
                <SectionHeader title="Contracts" className="mb-2" />
                {missions.length === 0 ? (
                  <p className="text-[14px] text-ink-muted">No contracts running.</p>
                ) : (
                  missions.map((m) => (
                    <div key={m.id} className="mb-3 last:mb-0">
                      <div className="flex items-center justify-between gap-2 text-[14px]">
                        <span className={m.completed ? "text-success" : "text-ink"}>
                          {m.title}{m.completed ? " (done)" : ""}
                        </span>
                        <span className="font-mono tabular-nums text-ink-faint">
                          {m.currentCount}/{m.targetCount}
                        </span>
                      </div>
                      <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-surface-sunken ring-1 ring-inset ring-edge">
                        <div
                          className={`h-1.5 rounded-full ${
                            m.completed ? "bg-success" : "bg-accent"
                          } motion-safe:transition-all`}
                          style={{
                            width: `${Math.min(
                              100,
                              (m.currentCount / m.targetCount) * 100
                            )}%`,
                          }}
                        />
                      </div>
                      {!m.completed && (
                        <p className="mt-1 text-[13px] text-ink-muted">
                          {m.description} · +{m.rewardXp} XP, +{m.rewardCredits} Cr
                        </p>
                      )}
                    </div>
                  ))
                )}
              </Panel>
            </div>

            <div className="min-w-0 space-y-5">
              <Panel>
                <SectionHeader title="Money and stores" className="mb-2" action={<Link href="/bank" className={SMALL_LINK}>Bank</Link>} />
                <StatList
                  rows={[
                    { label: "Credits", value: pilot.credits.toLocaleString("en-US"), tone: "warning" },
                    { label: "Sovereigns", value: <span className={SOVEREIGN_TEXT}>{pilot.tokens.toLocaleString("en-US")}</span> },
                    { label: "Ore", value: pilot.ore.toLocaleString("en-US") },
                    { label: "Herbs", value: pilot.herbs ?? 0 },
                    { label: "Fuel", value: `${pilot.fuel} of 10` },
                    { label: "Hull", value: `${pilot.hull} of 100` },
                    { label: "Sector", value: <span className="capitalize">{pilot.currentSector}</span> },
                  ]}
                />
              </Panel>

              <Panel>
                <SectionHeader title="Fight record" className="mb-2" action={<Link href="/battle" className={SMALL_LINK}>Battle Arena</Link>} />
                <table className="w-full text-[14px] tabular-nums">
                  <thead className="text-left text-[13px] text-ink-muted">
                    <tr>
                      <th className="py-2 font-normal"><span className="sr-only">Number</span></th>
                      <th className="py-2 text-right font-normal">Today</th>
                      <th className="py-2 text-right font-normal">All time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-edge border-t border-edge">
                    {record.map(([label, today, total]) => (
                      <tr key={label}>
                        <th scope="row" className="py-2 text-left font-normal text-ink-muted">{label}</th>
                        <td className="py-2 text-right font-semibold text-ink">{today.toLocaleString("en-US")}</td>
                        <td className="py-2 text-right font-semibold text-ink">{total.toLocaleString("en-US")}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Panel>

              {battleLogs.length > 0 && (
                <Panel>
                  <SectionHeader
                    title="Last fights"
                    className="mb-2 items-center"
                    action={
                      <Link href="/battle" className={SMALL_LINK}>
                        Fight
                      </Link>
                    }
                  />
                  <ul className="space-y-1.5">
                    {battleLogs.map((log) => (
                      <li
                        key={log.id}
                        className="flex items-center justify-between gap-2 rounded-control border border-edge bg-surface-sunken/60 px-2.5 py-2"
                      >
                        <div className="min-w-0">
                          <span
                            className={`mr-2 rounded-chip px-1.5 py-0.5 text-[12px] font-bold uppercase ${
                              log.result === "win"
                                ? "bg-success/10 text-success"
                                : "bg-danger/10 text-danger"
                            }`}
                          >
                            {log.result}
                          </span>
                          <span className="text-[14px] text-ink">
                            vs {log.opponentName}
                          </span>
                        </div>
                        <div className="shrink-0 text-right font-mono text-[12px] text-ink-faint">
                          +{log.xpGained} XP, {log.roundsCount} rounds
                        </div>
                      </li>
                    ))}
                  </ul>
                </Panel>
              )}
            </div>
          </div>
        </div>
      </main>
    </>
  );
}
