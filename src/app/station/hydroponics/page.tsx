import { authOptions } from "@/auth";
import { HydroponicsOrchestrator } from "@/components/game/hydroponics/orchestrator";
import { TopBar } from "@/components/layout/top-bar";
import { actionButtonClass } from "@/components/ui/action-button";
import { PageFrame } from "@/components/layout/page-frame";
import { getServerSession } from "next-auth";
import Link from "next/link";
import { redirect } from "next/navigation";

export default async function HydroponicsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");

  return (
    <>
      <TopBar session={session} />
      <PageFrame
        title="Hydroponics Bay"
        description="Grow plants and sell them for credits."
        under={[{ label: "Station", href: "/station" }]}
        action={<Link href="/garden" className={actionButtonClass()}>Walk around your farm</Link>}
      >
        <HydroponicsOrchestrator />
      </PageFrame>
    </>
  );
}
