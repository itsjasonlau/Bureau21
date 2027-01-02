import { authOptions } from "@/auth";
import { ActiveCorps } from "@/components/game/active-corps";
import { BattleHub } from "@/components/game/battle-hub";
import { TopBar } from "@/components/layout/top-bar";
import { PageHeader } from "@/components/ui/page-header";
import { PlaceList, type Place } from "@/components/ui/place-list";
import { ARENA_PICK_FIELDS, ARENA_PICK_ROWS, arenaPicks, arenaPicksWhere } from "@/lib/arena-picks";
import { loadPilotForPlay } from "@/lib/pilot-sync";
import { prisma } from "@/lib/prisma";
import { displayMaxLifeForce, pvpMinLifeForce } from "@/lib/vitals";
import { wornBy } from "@/lib/wardrobe/outfit";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";

const LOG_FIELDS = { id: true, opponentName: true, result: true, xpGained: true, creditsGained: true, createdAt: true } as const;
const LOGS_SHOWN = 5;

function placesFor(watching: number): readonly Place[] {
  return [
    { name: "Simulator", href: "/battle/simulator", does: "Practise against a hologram. You cannot get hurt" },
    { name: "Fight Pit", href: "/primaris/fight-pit", does: "Pay to fight a computer pilot near your level" },
    { name: "Scanner", href: "/battle/scanner", does: "Look for players by level and more" },
    { name: "Watchlist", href: "/battle/watchlist", does: watching === 0 ? "Keep a list of pilots you want to fight again" : `You are watching ${watching} ${watching === 1 ? "pilot" : "pilots"}` },
    { name: "Combat settings", href: "/battle/settings", does: "Choose how you fight" },
  ];
}

export default async function BattlePage({ searchParams }: { searchParams: Promise<{ target?: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");

  const { target } = await searchParams;
  const pilot = await loadPilotForPlay(session.user.id, session.user.name, { inventory: true });
  const [logs, mechas, watching, nearby] = await Promise.all([
    prisma.battleLog.findMany({ where: { pilotId: pilot.id }, orderBy: { createdAt: "desc" }, take: LOGS_SHOWN, select: LOG_FIELDS }),
    prisma.playerHero.findMany({
      where: { pilotId: pilot.id, active: true },
      orderBy: [{ level: "desc" }, { createdAt: "asc" }],
      select: { id: true, heroSlug: true, level: true },
    }),
    prisma.watchlist.count({ where: { pilotId: pilot.id } }),
    prisma.pilotState.findMany({ where: arenaPicksWhere(pilot), select: ARENA_PICK_FIELDS, orderBy: { lastActionAt: "desc" }, take: ARENA_PICK_ROWS }),
  ]);

  return (
    <>
      <TopBar session={session} pilot={pilot} />
      <main className="min-h-screen px-3 py-4">
        <div className="mx-auto max-w-6xl space-y-4">
          <PageHeader title="Battle" description="Fight other players for XP and credits." trail={[{ label: "Bridge", href: "/lobby" }]} />
          <BattleHub
            logs={logs.map((log) => ({ ...log, createdAt: log.createdAt.toISOString() }))}
            you={{ callsign: pilot.callsign, slug: pilot.characterSlug, worn: wornBy(pilot.inventory) }}
            life={{ left: pilot.lifeForce, max: displayMaxLifeForce(pilot), needed: pvpMinLifeForce(pilot) }}
            picks={arenaPicks(nearby, pilot.level, new Date())}
            initialTarget={target}
          />
          <div className="grid items-start gap-x-8 gap-y-6 pt-4 lg:grid-cols-2">
            <section>
              <h2 className="mb-2 text-[18px] font-semibold text-ink">More ways to fight</h2>
              <PlaceList places={placesFor(watching)} />
            </section>
            <ActiveCorps heroes={mechas} />
          </div>
        </div>
      </main>
    </>
  );
}
