import { authOptions } from "@/auth";
import { TopBar } from "@/components/layout/top-bar";
import { getOrCreatePilotState } from "@/lib/game-state";
import { HERO_TEMPLATES } from "@/lib/hero-data";
import { hktDayStart, isSameHktDay } from "@/lib/hkt";
import { mechaOffer } from "@/lib/mecha-offer";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { redirect } from "next/navigation";
import HeroesClient from "@/components/game/heroes-client";
import { PixelBanner } from "@/components/layout/pixel-banner";

const DAY_MS = 24 * 60 * 60 * 1000;

export default async function HeroesPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) redirect("/");

  const pilot = await getOrCreatePilotState(session.user.id, session.user.name);

  const heroRecords = await prisma.playerHero.findMany({
    where: { pilotId: pilot.id },
    orderBy: [{ active: "desc" }, { level: "desc" }, { createdAt: "asc" }],
  });

  const heroes = heroRecords.map((h) => ({
    ...h,
    createdAt: h.createdAt.toISOString(),
    template: HERO_TEMPLATES.find((t) => t.slug === h.heroSlug) ?? null,
  }));

  const now = new Date();
  const msUntilNextOffer = hktDayStart(now).getTime() + DAY_MS - now.getTime();

  return (
    <>
      <TopBar session={session} pilot={pilot} />
      <main className="min-h-screen bg-black px-3 py-4 text-ink">
        <div className="mx-auto max-w-3xl space-y-3">
          <Breadcrumb items={[{ label: "Bridge", href: "/lobby" }, { label: "Mechas" }]} />
          <PixelBanner scene="heroes" title="Mechas" subtitle="Your Battle Support Corps: AI souls bonded to combat hulls. Active mechas boost your stats every time you fight." />

          <HeroesClient
            initialHeroes={heroes}
            offer={mechaOffer(now)}
            pickedToday={pilot.lastPackAt !== null && isSameHktDay(pilot.lastPackAt, now)}
            msUntilNextOffer={msUntilNextOffer}
          />
        </div>
      </main>
    </>
  );
}
