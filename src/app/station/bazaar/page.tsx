import { authOptions } from "@/auth";
import { TopBar } from "@/components/layout/top-bar";
import { getOrCreatePilotState } from "@/lib/game-state";
import { itemTierLabel } from "@/lib/item-labels";
import { pawnValue } from "@/lib/pawn";
import { prisma } from "@/lib/prisma";
import { ItemPicture } from "@/components/game/gear/item-picture";
import { getServerSession } from "next-auth";
import Link from "next/link";
import { redirect } from "next/navigation";
import { STATION_DISTRICT, districtLockedMessage } from "@/lib/station-locks";
import { PixelBanner } from "@/components/layout/pixel-banner";

const TIER_COLORS: Record<number, string> = {
  1: "text-slate-300",
  2: "text-cyan-300",
  3: "text-amber-300",
};

/** What the Pawn Shop pays, the only place that buys gear. */
function formatPawnValue(value: number | null): string {
  return value === null ? "Cannot be sold" : `Sells for ${value.toLocaleString("en-US")} Cr`;
}

export default async function BazaarPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");

  const pilot = await getOrCreatePilotState(session.user.id, session.user.name, { inventory: true });
  // Server-side twin of the Station page lock: a locked district is not reachable by URL.
  if (districtLockedMessage(STATION_DISTRICT.bazaar, pilot.createdAt, new Date())) redirect("/station");

  // Top items for sale from all pilots (marketplace preview)
  const recentItems = await prisma.inventoryItem.findMany({
    orderBy: { createdAt: "desc" },
    take: 12,
    include: { pilot: { select: { callsign: true, characterSlug: true } } },
  });

  return (
    <>
      <TopBar session={session} pilot={pilot} />
      <main className="min-h-screen bg-black px-3 py-4">
        <div className="mx-auto max-w-5xl space-y-3">
          <div className="flex items-center gap-2 rounded-md border border-slate-800 bg-[#0a0d11] px-4 py-2.5">
            <Link href="/lobby" className="text-[13px] text-slate-500 hover:text-cyan-300">← Bridge</Link>
            <span className="text-slate-700">/</span>
            <Link href="/station" className="text-[13px] text-slate-500 hover:text-cyan-300">← Station</Link>
            <span className="text-slate-700">/</span>
            <span className="text-[13px] text-cyan-400">Bazaar</span>
          </div>

          <PixelBanner scene="bazaar" title="Bazaar" subtitle="The network marketplace. Browse loot carried by active pilots. Full P2P trading arrives in a future update." />

          {/* Sell your items */}
          <div className="rounded-md border border-slate-800 bg-[#0a0d11] p-4">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-[12px] uppercase tracking-[0.15em] text-slate-500">Your Inventory</p>
              <Link href="/inventory" className="text-[12px] text-cyan-600 hover:text-cyan-300">
                Manage →
              </Link>
            </div>
            {pilot.inventory.length === 0 ? (
              <p className="text-[13px] text-slate-400">No items in inventory. Head to the Armory or earn drops from field ops.</p>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {pilot.inventory.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between rounded border border-slate-800 bg-slate-900/40 px-2 py-2"
                  >
                    <ItemPicture name={item.name} type={item.type} tier={item.tier} size={44} className="mr-3" />
                    <div className="min-w-0 flex-1">
                      <p className={`text-[13px] font-medium ${TIER_COLORS[item.tier]}`}>
                        {item.name}
                      </p>
                      <p className="text-[12px] text-slate-400">
                        {itemTierLabel(item)} · {item.equipped ? "Equipped" : "Unequipped"}
                      </p>
                    </div>
                    <span className="text-[13px] text-amber-500">{formatPawnValue(pawnValue(item))}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Network marketplace */}
          <div className="rounded-md border border-slate-800 bg-[#0a0d11] p-4">
            <p className="mb-3 text-[12px] uppercase tracking-[0.15em] text-slate-500">
              Network Drop Feed (Latest 12)
            </p>
            {recentItems.length === 0 ? (
              <p className="text-[13px] text-slate-400">No items in circulation yet.</p>
            ) : (
              <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
                {recentItems.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center gap-2 rounded border border-slate-800/60 bg-slate-900/30 px-3 py-2"
                  >
                    <ItemPicture name={item.name} type={item.type} tier={item.tier} size={44} />
                    <div className="min-w-0">
                      <p className={`text-[13px] font-medium ${TIER_COLORS[item.tier]}`}>
                        {item.name}
                      </p>
                      <p className="text-[12px] text-slate-500">
                        {itemTierLabel(item)} · held by {item.pilot.callsign}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </main>
    </>
  );
}
