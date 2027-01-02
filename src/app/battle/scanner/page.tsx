import { authOptions } from "@/auth";
import { ScannerClient } from "@/components/game/scanner-client";
import { TopBar } from "@/components/layout/top-bar";
import { PageFrame } from "@/components/layout/page-frame";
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
      <PageFrame
        title="Scanner"
        description="Find a pilot to fight."
        under={[{ label: "Battle", href: "/battle" }]}
      >
        <ScannerClient syndicates={syndicates} level={typeof level === "string" ? level : undefined} isLastScan={cached === "true"} />
      </PageFrame>
    </>
  );
}
