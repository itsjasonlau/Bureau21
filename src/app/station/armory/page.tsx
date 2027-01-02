import { authOptions } from "@/auth";
import { Armory, type Offer } from "@/components/game/gear/armory";
import { TopBar } from "@/components/layout/top-bar";
import { INVENTORY_CAP } from "@/lib/economy";
import { CLEARANCE_TIERS, getClearance, getVendorCatalog } from "@/lib/equipment-data";
import { getOrCreatePilotState } from "@/lib/game-state";
import { itemBonusText } from "@/lib/item-bonus";
import { ARMORY_PRICES, ITEM_TEMPLATES, pilotBypassesEquipRequirements } from "@/lib/item-data";
import { getServerSession } from "next-auth";
import Link from "next/link";
import { redirect } from "next/navigation";

const GADGET_GROUPS: Record<string, string> = { weapon: "Weapons for station work", shield: "Shields", engine: "Engines" };

function offers(): Offer[] {
  const equipment = getVendorCatalog().map((e): Offer => {
    const { range, desc } = getClearance(e.tier);
    return {
      id: e.name, name: e.name, type: e.slot, equipped: false,
      tier: CLEARANCE_TIERS.findIndex((t) => t.id === e.tier) + 1,
      bonusType: e.slot === "weapon" ? "atk" : "def", bonusAmt: e.stat,
      counter: e.slot === "weapon" ? "weapons" : "armor",
      group: `${desc}, level ${range.replace("–", " to ")}`,
      price: e.price, level: e.lvl, notes: e.notes,
    };
  });
  const gadgets = ITEM_TEMPLATES.map(({ name, type, tier, bonusType, bonusAmt }): Offer => ({
    id: name, name, type, tier, bonusType, bonusAmt, equipped: false,
    counter: "gadgets", group: GADGET_GROUPS[type] ?? "Other", price: ARMORY_PRICES[tier] ?? 999, level: 1,
    notes: `${itemBonusText(bonusType, bonusAmt)}.`,
  }));
  return [...equipment, ...gadgets];
}

export default async function ArmoryPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");

  const pilot = await getOrCreatePilotState(session.user.id, session.user.name, { inventory: true });
  const isUnrestricted = await pilotBypassesEquipRequirements(session.user.id);
  const { characterSlug: slug, strength, atkSplit, level } = pilot;

  return (
    <>
      <TopBar session={session} pilot={pilot} />
      <main className="min-h-screen px-3 py-5 sm:px-6">
        <div className="mx-auto max-w-7xl">
          <div className="mb-4 flex items-baseline justify-between gap-4">
            <h1 className="font-display text-2xl uppercase tracking-[0.04em] text-ink sm:text-3xl">Armory</h1>
            <Link href="/station" className="inline-flex min-h-[44px] items-center text-[14px] font-semibold text-accent underline underline-offset-4">Back to the Station</Link>
          </div>
          <Armory
            offers={offers()}
            owned={pilot.inventory.map(({ id, name, type, tier, bonusType, bonusAmt, equipped }) => ({ id, name, type, tier, bonusType, bonusAmt, equipped }))}
            slotMax={INVENTORY_CAP}
            credits={pilot.credits}
            pilot={{ slug, strength, atkSplit, level }}
            isUnrestricted={isUnrestricted}
          />
        </div>
      </main>
    </>
  );
}
