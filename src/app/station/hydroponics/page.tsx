import { authOptions } from "@/auth";
import { HydroponicsOrchestrator } from "@/components/game/hydroponics/orchestrator";
import { TopBar } from "@/components/layout/top-bar";
import { actionButtonClass } from "@/components/ui/action-button";
import { PageHeader } from "@/components/ui/page-header";
import { Panel } from "@/components/ui/panel";
import { getServerSession } from "next-auth";
import Link from "next/link";
import { redirect } from "next/navigation";

export default async function HydroponicsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");

  return (
    <>
      <TopBar session={session} />
      <main className="min-h-screen px-3 py-4">
        <div className="mx-auto max-w-4xl space-y-4">
          <PageHeader title="Hydroponics Bay" description="Grow plants and sell them for credits." trail={[{ label: "Bridge", href: "/lobby" }, { label: "Station", href: "/station" }]} />
          <Panel className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-[16px] text-ink">You can also walk around this farm in the Garden.</p>
            <Link href="/garden" className={actionButtonClass()}>Open the Garden</Link>
          </Panel>
          <HydroponicsOrchestrator />
        </div>
      </main>
    </>
  );
}
