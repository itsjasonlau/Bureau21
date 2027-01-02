import { authOptions } from "@/auth";
import { PrimarisPlace } from "@/components/game/errand/primaris-place";
import { SalvageYardClient } from "@/components/game/salvage-yard-client";
import { getOrCreatePilotState } from "@/lib/game-state";
import { ARMORY_PRICES } from "@/lib/item-data";
import { prisma } from "@/lib/prisma";
import { salvageOffer } from "@/lib/salvage-offer";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";

export default async function SalvageYardPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");
  const pilot = await getOrCreatePilotState(session.user.id, session.user.name);
  const held = await prisma.inventoryItem.count({ where: { pilotId: pilot.id } });
  const now = new Date();
  const offer = salvageOffer(now);
  const armoryPrices = Object.fromEntries(offer.items.map((item) => [item.name, ARMORY_PRICES[item.tier]]));

  return (
    <PrimarisPlace href="/primaris/salvage-yard" session={session} pilot={pilot} title="Salvage Yard" description="Three pieces of gear from wrecked ships, new every day.">
      <SalvageYardClient
        motivation={{ value: pilot.motivation, at: pilot.lastMotivationAt.getTime() }}
        credits={pilot.credits}
        held={held}
        offer={offer}
        armoryPrices={armoryPrices}
        serverNow={now.getTime()}
      />
    </PrimarisPlace>
  );
}
