import { authOptions } from "@/auth";
import { TopBar } from "@/components/layout/top-bar";
import { getOrCreatePilotState } from "@/lib/game-state";
import { itemTierLabel } from "@/lib/item-labels";
import { pawnValue } from "@/lib/pawn";
import { prisma } from "@/lib/prisma";
import { ItemPicture } from "@/components/game/gear/item-picture";
import { actionButtonClass } from "@/components/ui/action-button";
import { PageHeader } from "@/components/ui/page-header";
import { Panel } from "@/components/ui/panel";
import { getServerSession } from "next-auth";
import Link from "next/link";
import { redirect } from "next/navigation";
import { STATION_DISTRICT, districtLockedMessage } from "@/lib/station-locks";

/** What the Pawn Shop pays, the only place that buys gear. */
function formatPawnValue(value: number | null): string {
  return value === null ? "Cannot be sold" : `Sells for ${value.toLocaleString("en-US")} credits`;
}

interface ItemLineProps {
  item: { name: string; type: string; tier: number };
  note: string;
}

function ItemLine({ item, note }: ItemLineProps) {
  return (
    <li className="flex min-w-0 items-center gap-3">
      <ItemPicture name={item.name} type={item.type} tier={item.tier} size={56} />
      <span className="min-w-0">
        <span className="block text-[16px] font-semibold leading-tight text-ink">{item.name}</span>
        <span className="mt-0.5 block text-[14px] leading-snug text-ink-muted">{note}</span>
      </span>
    </li>
  );
}

export default async function BazaarPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");

  const pilot = await getOrCreatePilotState(session.user.id, session.user.name, { inventory: true });
  // Server-side twin of the Station page lock: a locked district is not reachable by URL.
  if (districtLockedMessage(STATION_DISTRICT.bazaar, pilot.createdAt, new Date())) redirect("/station");

  // The newest items anyone holds, whatever they came from.
  const recentItems = await prisma.inventoryItem.findMany({
    orderBy: { createdAt: "desc" },
    take: 12,
    include: { pilot: { select: { callsign: true } } },
  });

  return (
    <>
      <TopBar session={session} pilot={pilot} />
      <main className="min-h-screen px-3 py-4">
        <div className="mx-auto max-w-6xl space-y-4">
          <PageHeader title="Bazaar" description="See what pilots here have found. You cannot trade with them yet." trail={[{ label: "Bridge", href: "/lobby" }, { label: "Station", href: "/station" }]} />

          <Panel>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-[18px] font-semibold text-ink">Your gear</h2>
              {pilot.inventory.length > 0 ? <Link href="/primaris/pawn-shop" className={actionButtonClass()}>Sell at the Pawn Shop</Link> : null}
            </div>
            {pilot.inventory.length === 0 ? (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-[16px] text-ink-muted">Nothing yet. Buy gear at the Armory, or find some on patrol.</p>
                <Link href="/station/armory" className={actionButtonClass({ variant: "primary" })}>Go to the Armory</Link>
              </div>
            ) : (
              <ul className="grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
                {pilot.inventory.map((item) => (
                  <ItemLine key={item.id} item={item} note={`${itemTierLabel(item)}${item.equipped ? ", worn" : ""}. ${formatPawnValue(pawnValue(item))}`} />
                ))}
              </ul>
            )}
          </Panel>

          <Panel>
            <h2 className="mb-4 text-[18px] font-semibold text-ink">New on the station</h2>
            {recentItems.length === 0 ? (
              <p className="text-[16px] text-ink-muted">Nobody has found anything yet.</p>
            ) : (
              <ul className="grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
                {recentItems.map((item) => (
                  <ItemLine key={item.id} item={item} note={`${itemTierLabel(item)}, owned by ${item.pilot.callsign}`} />
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </main>
    </>
  );
}
