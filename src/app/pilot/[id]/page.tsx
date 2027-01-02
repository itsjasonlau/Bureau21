import { authOptions } from "@/auth";
import { PageFrame } from "@/components/layout/page-frame";
import { TopBar } from "@/components/layout/top-bar";
import { formatStat } from "@/components/format";
import { PilotHero } from "@/components/game/pilot/pilot-hero";
import { LoadoutList } from "@/components/game/gear/loadout-list";
import { ProfileSafety } from "@/components/game/profile-safety";
import { EngageButton } from "@/components/game/engage-button";
import { actionButtonClass } from "@/components/ui/action-button";
import { Panel } from "@/components/ui/panel";
import { SectionHeader } from "@/components/ui/section-header";
import { StatList } from "@/components/ui/stat-list";
import { wornBy } from "@/lib/wardrobe/outfit";
import type { WornItem } from "@/lib/wardrobe/types";
import { calculateATK, calculateDEF, xpForLevel, getConfidenceCap, getCombatBonuses } from "@/lib/constants";
import { getOrCreatePilotState } from "@/lib/game-state";
import { simulateWinChance } from "@/lib/battle-engine";
import { isCommsBlocked } from "@/lib/comms-block";
import { ADMIN_ROLE } from "@/lib/access";
import { FINDABLE_PILOT } from "@/lib/pilot-visibility";
import { prisma } from "@/lib/prisma";
import { displayMaxLifeForce } from "@/lib/vitals";
import { getServerSession } from "next-auth";
import Link from "next/link";
import { redirect, notFound } from "next/navigation";

export default async function PilotProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");

  const { id } = await params;

  const isOwnProfile = id === session.user.id;
  const canSeeHidden = isOwnProfile || session.user.role === ADMIN_ROLE;
  const pilot = await prisma.pilotState.findFirst({
    where: { userId: id, ...(canSeeHidden ? {} : FINDABLE_PILOT) },
    include: { inventory: true, user: { select: { role: true, createdAt: true } } },
  });

  if (!pilot) notFound();

  const { weaponBonus, armorBonus } = getCombatBonuses(pilot.inventory);
  const atk = calculateATK(pilot.strength, pilot.atkSplit, weaponBonus);
  const def = calculateDEF(pilot.strength, pilot.atkSplit, armorBonus);
  const maxXp = xpForLevel(pilot.level);
  const maxLF = displayMaxLifeForce(pilot);

  const battleLogs = await prisma.battleLog.findMany({
    where: { pilotId: pilot.id },
    select: { result: true, xpGained: true },
  });
  const totalWins = battleLogs.filter((l) => l.result === "win").length;
  const totalLosses = battleLogs.filter((l) => l.result === "loss").length;
  const totalStalemates = battleLogs.filter((l) => l.result === "stalemate").length;

  const now = Date.now();
  const accountAgeDays = Math.floor(
    (now - new Date(pilot.user.createdAt).getTime()) / (1000 * 60 * 60 * 24)
  );

  const isOnline =
    (now - new Date(pilot.lastActionAt).getTime()) / 1000 < 300;

  // ── Snoop Analysis: simulate win chance ──
  const isBlocked = !isOwnProfile && (await isCommsBlocked(session.user.id, pilot.userId));
  let viewerPilot: { callsign: string; slug: string; worn: WornItem[] } | null = null;
  let snoopAnalysis: { winPct: number; avgRounds: number; avgLfRemaining: number } | null = null;

  if (!isOwnProfile) {
    const viewer = await getOrCreatePilotState(session.user.id, session.user.name);
    const viewerInventory = await prisma.inventoryItem.findMany({
      where: { pilotId: viewer.id },
      select: { name: true, type: true, bonusType: true, bonusAmt: true, equipped: true },
    });
    viewerPilot = { callsign: viewer.callsign, slug: viewer.characterSlug, worn: wornBy(viewerInventory) };

    snoopAnalysis = simulateWinChance(
      {
        callsign: viewer.callsign,
        level: viewer.level,
        lifeForce: viewer.lifeForce,
        strength: viewer.strength,
        speed: viewer.speed,
        confidence: viewer.confidence,
        panic: viewer.panic,
        atkSplit: viewer.atkSplit,
        characterSlug: viewer.characterSlug,
        inventory: viewerInventory,
      },
      {
        callsign: pilot.callsign,
        level: pilot.level,
        lifeForce: pilot.lifeForce,
        strength: pilot.strength,
        speed: pilot.speed,
        confidence: pilot.confidence,
        panic: pilot.panic,
        atkSplit: pilot.atkSplit,
        characterSlug: pilot.characterSlug,
        inventory: pilot.inventory.map((i) => ({ type: i.type, bonusType: i.bonusType, bonusAmt: i.bonusAmt, equipped: i.equipped })),
      }
    );
  }

  const fights = battleLogs.length;
  const winRate = fights > 0 ? `${Math.round((totalWins / fights) * 100)}%` : "No fights yet";

  return (
    <>
      <TopBar session={session} />
      <PageFrame title="Pilot profile" description={isOwnProfile ? "Your pilot, gear and record. Other pilots cannot see your exact stats." : "Who this pilot is, and how a fight would go."}>
        <PilotHero
          slug={pilot.characterSlug}
          callsign={pilot.callsign}
          worn={wornBy(pilot.inventory)}
          online={isOnline}
          facts={[
            { label: "Level", value: pilot.level },
            ...(isOwnProfile ? [{ label: "Attack", value: atk }, { label: "Defence", value: def }] : []),
            { label: "Kills", value: pilot.kills },
            { label: "Bounty", value: `${pilot.bounty.toLocaleString("en-US")} credits` },
            { label: "On the station for", value: `${accountAgeDays} ${accountAgeDays === 1 ? "day" : "days"}` },
          ]}
        >
          <div className="mt-5 border-t border-edge pt-4">
            <h2 className="mb-3 text-[14px] font-semibold text-ink">Wearing</h2>
            <LoadoutList items={pilot.inventory} />
            {isOwnProfile ? <Link href="/inventory" className={actionButtonClass({ size: "sm", className: "mt-4" })}>Change gear</Link> : null}
          </div>
        </PilotHero>

        {snoopAnalysis && viewerPilot && (
          <EngageButton
            targetUserId={pilot.userId}
            target={{ callsign: pilot.callsign, slug: pilot.characterSlug, worn: wornBy(pilot.inventory) }}
            you={viewerPilot}
            winPct={snoopAnalysis.winPct}
            avgRounds={snoopAnalysis.avgRounds}
            avgLfRemaining={snoopAnalysis.avgLfRemaining}
          />
        )}

        <div className="grid items-start gap-5 md:grid-cols-2">
          <Panel>
            <SectionHeader title={`${pilot.callsign}'s condition`} className="mb-2" />
            {isOwnProfile ? <StatList
              rows={[
                { label: "Life Force", value: `${pilot.lifeForce} of ${maxLF}`, tone: pilot.lifeForce * 2 < maxLF ? "danger" : "success" },
                { label: "XP", value: `${pilot.xp} of ${maxXp}` },
                { label: "Strength", value: pilot.strength.toFixed(2) },
                { label: "Speed", value: pilot.speed.toFixed(2) },
                { label: "Confidence", value: `${formatStat(pilot.confidence)} of ${getConfidenceCap(pilot.characterSlug)}` },
                { label: "Gym streak", value: `${pilot.gymStreak} ${pilot.gymStreak === 1 ? "day" : "days"}` },
              ]}
            /> : (
              <>
                <p className="text-[15px] leading-relaxed text-ink-muted">Exact stats are private. The Info Broker sells a file with all of them.</p>
                <Link href="/primaris/info-broker" className={actionButtonClass({ className: "mt-4" })}>Go to the Info Broker</Link>
              </>
            )}
          </Panel>
          <Panel>
            <SectionHeader title="Fight record" className="mb-2" />
            <StatList
              rows={[
                { label: "Fights", value: fights },
                { label: "Won", value: totalWins, tone: "success" },
                { label: "Lost", value: totalLosses, tone: "danger" },
                { label: "Drawn", value: totalStalemates },
                { label: "Win rate", value: winRate },
                { label: "Sector", value: <span className="capitalize">{pilot.currentSector}</span> },
              ]}
            />
          </Panel>
        </div>

        {!isOwnProfile && <ProfileSafety userId={pilot.userId} callsign={pilot.callsign} initialBlocked={isBlocked} />}
      </PageFrame>
    </>
  );
}
