import { authOptions } from "@/auth";
import { GearRoom } from "@/components/game/gear/gear-room";
import { TopBar } from "@/components/layout/top-bar";
import { INVENTORY_CAP } from "@/lib/economy";
import { getOrCreatePilotState } from "@/lib/game-state";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";

export default async function InventoryPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");

  const pilot = await getOrCreatePilotState(session.user.id, session.user.name);
  const items = await prisma.inventoryItem.findMany({
    where: { pilotId: pilot.id },
    orderBy: [{ equipped: "desc" }, { tier: "desc" }, { createdAt: "desc" }],
    select: { id: true, name: true, type: true, tier: true, bonusType: true, bonusAmt: true, equipped: true },
  });
  const { id, callsign, characterSlug: slug, strength, atkSplit } = pilot;

  return (
    <>
      <TopBar session={session} pilot={pilot} />
      <main className="min-h-screen px-3 py-5 sm:px-6">
        <div className="mx-auto max-w-7xl">
          <h1 className="mb-4 font-display text-2xl uppercase tracking-[0.04em] text-ink sm:text-3xl">Gear Room</h1>
          <GearRoom initialItems={items} slotMax={INVENTORY_CAP} pilot={{ id, callsign, slug, strength, atkSplit }} />
        </div>
      </main>
    </>
  );
}
