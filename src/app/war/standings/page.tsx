import { authOptions } from "@/auth";
import { StandingsClient } from "@/components/game/fleet/standings-client";
import { WarViews } from "@/components/game/fleet/war-views";
import { TopBar } from "@/components/layout/top-bar";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { lobbyLink, NAV_LABELS } from "@/lib/navigation";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";

export default async function StandingsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");

  return (
    <>
      <TopBar session={session} />
      <main className="min-h-screen px-3 py-4">
        <div className="mx-auto max-w-7xl space-y-3">
          <Breadcrumb
            items={[{ label: lobbyLink.label, href: lobbyLink.href }, { label: NAV_LABELS.war, href: "/war" }, { label: "Season standings" }]}
          />
          <h1 className="font-display pt-1 text-2xl uppercase tracking-[0.04em] text-ink sm:text-3xl">{NAV_LABELS.war}</h1>
          <WarViews current="standings" />
          <StandingsClient />
        </div>
      </main>
    </>
  );
}
