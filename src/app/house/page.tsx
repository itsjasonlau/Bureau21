import { authOptions } from "@/auth";
import { LoadoutList } from "@/components/game/gear/loadout-list";
import { FightsSection } from "@/components/game/house/fights-section";
import { HealthSection } from "@/components/game/house/health-section";
import { OneTimeJobs } from "@/components/game/house/one-time-jobs";
import { SuppliesSection } from "@/components/game/house/supplies-section";
import { PilotHero } from "@/components/game/pilot/pilot-hero";
import { StatAllocator } from "@/components/game/stat-allocator";
import { PageFrame } from "@/components/layout/page-frame";
import { TopBar } from "@/components/layout/top-bar";
import { actionButtonClass } from "@/components/ui/action-button";
import { calculateATK, calculateDEF, getCombatBonuses, getConfidenceCap, hpPerPoint } from "@/lib/constants";
import { formatNumber } from "@/lib/fleet-view/format";
import { canonicalMissions } from "@/lib/game-state";
import { loadFightRecord } from "@/lib/house/fight-record";
import { DAILY_CONTRACT_TITLE_PREFIX } from "@/lib/daily-contracts";
import { loadPilotForPlay } from "@/lib/pilot-sync";
import { prisma } from "@/lib/prisma";
import { getAccountAgeDays } from "@/lib/station-locks";
import { wornBy } from "@/lib/wardrobe/outfit";
import { getServerSession } from "next-auth";
import Link from "next/link";
import { redirect } from "next/navigation";

async function loadOneTimeJobs(pilotId: string) {
  const missions = await prisma.mission.findMany({
    where: { pilotId, NOT: { title: { startsWith: DAILY_CONTRACT_TITLE_PREFIX } } },
    orderBy: { targetCount: "asc" },
  });
  return canonicalMissions(missions);
}

type Pilot = Awaited<ReturnType<typeof loadPilotForPlay>>;

function heroFacts(pilot: Pilot, now: Date) {
  const { weaponBonus, armorBonus } = getCombatBonuses(pilot.inventory);
  const days = getAccountAgeDays(pilot.createdAt, now);
  return [
    { label: "Level", value: pilot.level },
    { label: "Attack", value: formatNumber(calculateATK(pilot.strength, pilot.atkSplit, weaponBonus)) },
    { label: "Defence", value: formatNumber(calculateDEF(pilot.strength, pilot.atkSplit, armorBonus)) },
    { label: "Kills", value: formatNumber(pilot.kills) },
    { label: "Bounty", value: `${formatNumber(pilot.bounty)} credits` },
    { label: "On the station for", value: `${days} ${days === 1 ? "day" : "days"}` },
  ];
}

export default async function HousePage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");

  const pilot = await loadPilotForPlay(session.user.id, session.user.name, { inventory: true });
  const now = new Date();
  const [jobs, record] = await Promise.all([loadOneTimeJobs(pilot.id), loadFightRecord(pilot.id, now)]);

  return (
    <>
      <TopBar session={session} pilot={pilot} />
      <PageFrame title="House" description="How strong you are, what you wear and what you own.">
        <PilotHero slug={pilot.characterSlug} callsign={pilot.callsign} worn={wornBy(pilot.inventory)} facts={heroFacts(pilot, now)}>
          <div className="mt-5 border-t border-edge pt-4">
            <h2 className="mb-3 text-[16px] font-semibold text-ink">Wearing</h2>
            <LoadoutList items={pilot.inventory} />
            <div className="mt-5 flex flex-wrap gap-2">
              <Link href="/inventory" className={actionButtonClass({ variant: "primary", size: "sm" })}>Change gear</Link>
              <Link href="/primaris/tattoo-parlor" className={actionButtonClass({ size: "sm" })}>Change look</Link>
            </div>
          </div>
        </PilotHero>

        {pilot.unspentPoints > 0 ? (
          <StatAllocator
            unspentPoints={pilot.unspentPoints}
            level={pilot.level}
            hpPerPoint={hpPerPoint(pilot.level)}
            confidenceCap={getConfidenceCap(pilot.characterSlug)}
          />
        ) : null}

        <HealthSection pilot={pilot} />
        <FightsSection record={record} />
        <div className={`grid items-start gap-5 ${jobs.length > 0 ? "lg:grid-cols-2" : ""}`}>
          <SuppliesSection pilot={pilot} />
          {jobs.length > 0 ? <OneTimeJobs jobs={jobs} /> : null}
        </div>
      </PageFrame>
    </>
  );
}
