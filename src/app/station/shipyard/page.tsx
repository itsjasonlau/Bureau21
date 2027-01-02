import { authOptions } from "@/auth";
import { ShipyardClient } from "@/components/game/fleet/shipyard-client";
import { TopBar } from "@/components/layout/top-bar";
import { PageFrame } from "@/components/layout/page-frame";
import { actionButtonClass } from "@/components/ui/action-button";
import { NAV_LABELS } from "@/lib/navigation";
import { getServerSession } from "next-auth";
import Link from "next/link";
import { redirect } from "next/navigation";

export default async function ShipyardPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");

  return (
    <>
      <TopBar session={session} />
      <PageFrame
        title={NAV_LABELS.shipyard}
        description="Turn ore into alloy, then build warships with it."
        under={[{ label: "Station", href: "/station" }]}
        action={<Link href="/war" className={actionButtonClass()}>Open {NAV_LABELS.war}</Link>}
      >
        <ShipyardClient />
      </PageFrame>
    </>
  );
}
