import { authOptions } from "@/auth";
import { DockingBayClient } from "@/components/game/docking-bay-client";
import { TopBar } from "@/components/layout/top-bar";
import { PageFrame } from "@/components/layout/page-frame";
import { NearbyPlaces } from "@/components/ui/nearby-places";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";

export default async function DockingBayPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");

  return (
    <>
      <TopBar session={session} />
      <PageFrame
        title="Docking Bay"
        description="Take a contract and get paid at once."
        under={[{ label: "Station", href: "/station" }]}
        aside={<NearbyPlaces href="/station/docking-bay" />}
      >
        <DockingBayClient />
      </PageFrame>
    </>
  );
}
