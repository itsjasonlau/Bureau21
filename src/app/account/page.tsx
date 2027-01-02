import { authOptions } from "@/auth";
import { AppearanceSelector } from "@/components/game/appearance-selector";
import { TopBar } from "@/components/layout/top-bar";
import { actionButtonClass } from "@/components/ui/action-button";
import { PageHeader } from "@/components/ui/page-header";
import { Paper, Stamp } from "@/components/ui/paper";
import { INVENTORY_CAP } from "@/lib/constants";
import { getOrCreatePilotState } from "@/lib/game-state";
import { NAV_LABELS } from "@/lib/navigation";
import { prisma } from "@/lib/prisma";
import { getStarterCharacter } from "@/lib/starter-characters";
import { getServerSession } from "next-auth";
import Link from "next/link";
import { redirect } from "next/navigation";

const DAY_MS = 24 * 60 * 60 * 1000;

const LINKS = [
  { label: "Settings", href: "/settings" },
  { label: "QuickPosts", href: "/quickposts" },
  { label: "House", href: "/house" },
  { label: NAV_LABELS.gear, href: "/inventory" },
  { label: "Bank", href: "/bank" },
  { label: "Gym", href: "/gym" },
  { label: "Battle", href: "/battle" },
] as const;

export default async function AccountPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");

  const pilot = await getOrCreatePilotState(session.user.id, session.user.name);
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, name: true, email: true, role: true, createdAt: true, suspended: true },
  });
  if (!user) redirect("/");

  const itemCount = await prisma.inventoryItem.count({ where: { pilotId: pilot.id } });
  const ageDays = Math.floor((new Date().getTime() - user.createdAt.getTime()) / DAY_MS);
  const role = user.role ?? "player";

  const details = [
    { label: "Email", value: user.email ?? "None" },
    { label: "Look", value: getStarterCharacter(pilot.characterSlug).name },
    { label: "Account type", value: role.charAt(0).toUpperCase() + role.slice(1) },
    { label: "Playing for", value: `${ageDays.toLocaleString("en-US")} ${ageDays === 1 ? "day" : "days"}` },
  ];
  const numbers = [
    { label: "Level", value: pilot.level.toLocaleString("en-US") },
    { label: "XP", value: pilot.xp.toLocaleString("en-US") },
    { label: "Credits", value: pilot.credits.toLocaleString("en-US") },
    { label: "Sovereigns", value: pilot.tokens.toLocaleString("en-US") },
    { label: "Items", value: `${itemCount} of ${INVENTORY_CAP}` },
    { label: "Kills", value: (pilot.kills ?? 0).toLocaleString("en-US") },
  ];

  return (
    <>
      <TopBar session={session} pilot={pilot} />
      <main className="min-h-screen px-3 py-4">
        <div className="mx-auto max-w-4xl space-y-6">
          <PageHeader title="Account" description="Your details, and how your pilot looks." trail={[{ label: "Bridge", href: "/lobby" }]} />

          <Paper form="Form 1" subject="Pilot record">
            <div className="flex items-start justify-between gap-4">
              <h2 className="min-w-0 text-[24px] font-semibold leading-tight [overflow-wrap:anywhere]">{pilot.callsign}</h2>
              <Stamp isGood={!user.suspended}>{user.suspended ? "Suspended" : "Active"}</Stamp>
            </div>
            <dl className="mt-4 grid gap-x-8 sm:grid-cols-2">
              {details.map(({ label, value }) => (
                <div key={label} className="flex items-baseline justify-between gap-4 border-t border-[rgb(var(--t-paper-edge))] py-2.5">
                  <dt className="shrink-0 text-[14px] text-[rgb(var(--t-paper-faint))]">{label}</dt>
                  <dd className="min-w-0 text-right text-[15px] font-semibold [overflow-wrap:anywhere]">{value}</dd>
                </div>
              ))}
            </dl>
            <dl className="grid grid-cols-3 gap-x-4 gap-y-4 border-t border-[rgb(var(--t-paper-edge))] pt-4 sm:grid-cols-6">
              {numbers.map(({ label, value }) => (
                <div key={label} className="flex flex-col-reverse justify-end">
                  <dt className="text-[13px] text-[rgb(var(--t-paper-faint))]">{label}</dt>
                  <dd className="text-[18px] font-semibold tabular-nums">{value}</dd>
                </div>
              ))}
            </dl>
          </Paper>

          <section aria-labelledby="look-heading">
            <h2 id="look-heading" className="mb-3 text-[18px] font-semibold text-ink">Change your look</h2>
            <AppearanceSelector currentSlug={pilot.characterSlug} initialCredits={pilot.credits} initialSelections={pilot.appearanceSelections} />
          </section>

          <nav aria-label="Related pages" className="flex flex-wrap gap-2 border-t border-edge pt-4">
            {LINKS.map(({ label, href }) => <Link key={href} href={href} className={actionButtonClass({ size: "sm" })}>{label}</Link>)}
          </nav>
        </div>
      </main>
    </>
  );
}
