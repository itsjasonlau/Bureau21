import { authOptions } from "@/auth";
import { StandingsClient } from "@/components/game/fleet/standings-client";
import { WarViews } from "@/components/game/fleet/war-views";
import { TopBar } from "@/components/layout/top-bar";
import { PageFrame } from "@/components/layout/page-frame";
import { NAV_LABELS } from "@/lib/navigation";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";

export default async function StandingsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");

  return (
    <>
      <TopBar session={session} />
      <PageFrame title="Season standings" description="See who holds the most land and wins the most battles." under={[{ label: NAV_LABELS.war, href: "/war" }]}>
        <WarViews current="standings" />
        <StandingsClient />
      </PageFrame>
    </>
  );
}
