import { authOptions } from "@/auth";
import { HydroponicsOrchestrator } from "@/components/game/hydroponics/orchestrator";
import { TopBar } from "@/components/layout/top-bar";
import { actionButtonClass } from "@/components/ui/action-button";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { PixelBanner } from "@/components/layout/pixel-banner";

export default async function HydroponicsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");

  return (
    <div className="min-h-screen text-ink">
      <TopBar session={session} />
      <main className="mx-auto max-w-4xl px-4 py-8">
        <div className="mb-4"><Breadcrumb items={[{ label: "Bridge", href: "/lobby" }, { label: "Station", href: "/station" }, { label: "Hydroponics Bay" }]} /></div>

        <PixelBanner scene="hydroponics" title="Hydroponics Bay" subtitle="Grow alien plants and sell each harvest on the station market for credits." />

        <p className="my-4 flex flex-wrap items-center justify-between gap-3 rounded-panel border border-edge bg-surface-raised px-4 py-3 text-[14px] text-ink">
          The same farm is now a garden you can walk around in.
          <Link href="/garden" className={actionButtonClass({ variant: "primary", size: "sm" })}>Open the Garden</Link>
        </p>

        <HydroponicsOrchestrator />
      </main>
    </div>
  );
}
