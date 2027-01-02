import { authOptions } from "@/auth";
import { HydroponicsOrchestrator } from "@/components/game/hydroponics/orchestrator";
import { TopBar } from "@/components/layout/top-bar";
import { actionButtonClass } from "@/components/ui/action-button";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { PixelBanner } from "@/components/layout/pixel-banner";

export default async function HydroponicsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");

  return (
    <div className="min-h-screen bg-[#0a0d11] text-slate-100">
      <TopBar session={session} />
      <main className="mx-auto max-w-4xl px-4 py-8">
        <div className="mb-6 flex items-center gap-2 text-sm text-slate-500">
          <Link href="/lobby" className="hover:text-cyan-300 transition-colors">← Bridge</Link>
          <span>/</span>
          <Link href="/station" className="hover:text-cyan-400 transition-colors">← Station</Link>
          <span>/</span>
          <span className="text-slate-300">Hydroponics Bay</span>
        </div>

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
