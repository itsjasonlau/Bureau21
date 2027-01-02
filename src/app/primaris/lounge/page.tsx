import { authOptions } from "@/auth";
import { count } from "@/components/game/errand/post";
import { PrimarisPlace } from "@/components/game/errand/primaris-place";
import { PilotAvatar } from "@/components/game/pilot/pilot-art";
import { actionButtonClass } from "@/components/ui/action-button";
import { Panel } from "@/components/ui/panel";
import { FINDABLE_PILOT } from "@/lib/pilot-visibility";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import Link from "next/link";
import { redirect } from "next/navigation";

const MINUTE_MS = 60_000;
const SEEN_WITHIN_MINUTES = 30;
const SHOWN_MAX = 50;

interface Guest { userId: string; callsign: string; level: number; characterSlug: string; currentSector: string; updatedAt: Date }

export default async function LoungePage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");

  const now = new Date();
  const seenRecently = { ...FINDABLE_PILOT, updatedAt: { gte: new Date(now.getTime() - SEEN_WITHIN_MINUTES * MINUTE_MS) } };
  const [guests, seenCount, totalPilots] = await Promise.all([
    prisma.pilotState.findMany({
      where: seenRecently,
      select: { userId: true, callsign: true, level: true, characterSlug: true, currentSector: true, updatedAt: true },
      orderBy: { updatedAt: "desc" },
      take: SHOWN_MAX,
    }),
    prisma.pilotState.count({ where: seenRecently }),
    prisma.pilotState.count({ where: FINDABLE_PILOT }),
  ]);
  const others = guests.filter(({ userId }) => userId !== session.user.id);
  const othersCount = seenCount - (guests.length - others.length);

  return (
    <PrimarisPlace href="/primaris/lounge" session={session} title="Lounge" description={`See who was on the station in the last ${SEEN_WITHIN_MINUTES} minutes.`}>
      <Panel padding="none">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 p-4">
          <div>
            <h2 className="text-[20px] font-semibold text-ink">{headline(othersCount)}</h2>
            <p className="text-[14px] text-ink-muted">{count(totalPilots)} pilots live on the station in all.</p>
          </div>
          <Link href="/chat" className={actionButtonClass({ variant: "primary" })}>Say hello in Town Hall</Link>
        </div>
        {others.length > 0 ? (
          <ul className="divide-y divide-edge border-t border-edge">
            {others.map((guest) => <GuestRow key={guest.userId} guest={guest} now={now.getTime()} />)}
          </ul>
        ) : null}
      </Panel>
      {othersCount > others.length ? <p className="text-[14px] text-ink-muted">These are the {others.length} seen last.</p> : null}
    </PrimarisPlace>
  );
}

function headline(others: number): string {
  if (others === 0) return "You are the only one here";
  return others === 1 ? "1 other pilot is around" : `${count(others)} other pilots are around`;
}

function GuestRow({ guest, now }: { guest: Guest; now: number }) {
  const minutes = Math.floor((now - guest.updatedAt.getTime()) / MINUTE_MS);
  return (
    <li>
      <Link
        href={`/pilot/${guest.userId}`}
        className="group grid grid-cols-[56px_minmax(0,1fr)_auto] items-center gap-4 px-4 py-3 transition-colors hover:bg-surface-raised focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
      >
        <PilotAvatar slug={guest.characterSlug} size={56} decorative />
        <span className="min-w-0">
          <span className="block text-[18px] font-semibold text-ink underline-offset-4 [overflow-wrap:anywhere] group-hover:underline">{guest.callsign}</span>
          <span className="block text-[14px] text-ink-muted">Level {guest.level}, in {guest.currentSector}</span>
        </span>
        <span className="text-right text-[14px] tabular-nums text-ink-muted">{minutes < 1 ? "Just now" : `${minutes} min ago`}</span>
      </Link>
    </li>
  );
}
