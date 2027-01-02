import { authOptions } from "@/auth";
import { WarClient } from "@/components/game/fleet/war-client";
import { WarViews } from "@/components/game/fleet/war-views";
import { TopBar } from "@/components/layout/top-bar";
import { PageFrame } from "@/components/layout/page-frame";
import { NAV_LABELS } from "@/lib/navigation";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";

export default async function WarPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");

  return (
    <>
      <TopBar session={session} />
      <PageFrame title={NAV_LABELS.war} description="Raid pirates, take land and defend it with your ships.">
        <WarViews current="map" />
        <WarClient />
      </PageFrame>
    </>
  );
}
