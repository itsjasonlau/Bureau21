import { authOptions } from "@/auth";
import { ScannerClient } from "@/components/game/scanner-client";
import { TopBar } from "@/components/layout/top-bar";
import { PageHeader } from "@/components/ui/page-header";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";

interface Props {
  searchParams: Promise<{ cached?: string | string[]; level?: string | string[] }>;
}

export default async function ScannerPage({ searchParams }: Props) {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");

  const { cached, level } = await searchParams;
  const syndicates = await prisma.syndicate.findMany({
    select: { id: true, name: true, tag: true },
    orderBy: { name: "asc" },
  });

  return (
    <>
      <TopBar session={session} />
      <main className="min-h-screen px-3 py-4">
        <div className="mx-auto max-w-6xl space-y-4">
          <PageHeader
            title="Scanner"
            description="Find a pilot to fight."
            trail={[{ label: "Bridge", href: "/lobby" }, { label: "Battle", href: "/battle" }]}
          />
          <ScannerClient syndicates={syndicates} level={typeof level === "string" ? level : undefined} isLastScan={cached === "true"} />
        </div>
      </main>
    </>
  );
}
