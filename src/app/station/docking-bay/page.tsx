import { authOptions } from "@/auth";
import { DockingBayClient } from "@/components/game/docking-bay-client";
import { TopBar } from "@/components/layout/top-bar";
import { PageHeader } from "@/components/ui/page-header";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";

export default async function DockingBayPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");

  return (
    <>
      <TopBar session={session} />
      <main className="min-h-screen px-3 py-4">
        <div className="mx-auto max-w-4xl space-y-4">
          <PageHeader title="Docking Bay" description="Take a contract and get paid at once." trail={[{ label: "Bridge", href: "/lobby" }, { label: "Station", href: "/station" }]} />
          <DockingBayClient />
        </div>
      </main>
    </>
  );
}
