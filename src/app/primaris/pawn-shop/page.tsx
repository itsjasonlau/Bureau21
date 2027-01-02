import { authOptions } from "@/auth";
import { PrimarisPlace } from "@/components/game/errand/primaris-place";
import { PawnShopClient } from "@/components/game/pawn-shop-client";
import { getOrCreatePilotState } from "@/lib/game-state";
import { itemTierLabel } from "@/lib/item-labels";
import { pawnValue } from "@/lib/pawn";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";

export default async function PawnShopPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");
  const pilot = await getOrCreatePilotState(session.user.id, session.user.name);
  const unequippedItems = await prisma.inventoryItem.findMany({
    where: { pilotId: pilot.id, equipped: false },
    orderBy: { tier: "desc" },
  });

  return (
    <PrimarisPlace href="/primaris/pawn-shop" session={session} pilot={pilot} title="Pawn Shop" description="Sell gear you are not wearing.">
      <PawnShopClient
        credits={pilot.credits}
        items={unequippedItems.map((item) => ({
          id: item.id,
          name: item.name,
          type: item.type,
          tier: item.tier,
          tierLabel: itemTierLabel(item),
          bonusType: item.bonusType,
          bonusAmt: item.bonusAmt,
          pawnValue: pawnValue(item),
        }))}
      />
    </PrimarisPlace>
  );
}
