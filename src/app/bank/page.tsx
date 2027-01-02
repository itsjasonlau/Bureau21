import { authOptions } from "@/auth";
import { BankClient } from "@/components/game/bank/bank-client";
import { TopBar } from "@/components/layout/top-bar";
import { PageHeader } from "@/components/ui/page-header";
import { getOrCreatePilotState } from "@/lib/game-state";
import { GAME_CONSTANTS } from "@/lib/constants";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function BankPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");

  const [pilot, global, ventureCard, limitlessCard, wealthInvestments] = await Promise.all([
    getOrCreatePilotState(session.user.id, session.user.name),
    prisma.gameGlobal.findUnique({ where: { id: "singleton" } }),
    prisma.inventoryItem.findFirst({
      where: {
        pilot: { userId: session.user.id },
        name: "Centurion Venture Card",
        type: "special",
      },
    }),
    prisma.inventoryItem.findFirst({
      where: {
        pilot: { userId: session.user.id },
        name: "Nexus Limitless Yield",
        type: "special",
      },
    }),
    prisma.wealthInvestment.findMany({
      where: { pilot: { userId: session.user.id } },
      orderBy: { createdAt: "asc" },
    }),
  ]);

  return (
    <>
      <TopBar session={session} pilot={pilot} />
      <main className="min-h-screen px-3 py-4">
        <div className="mx-auto max-w-4xl space-y-4">
          <PageHeader title="Bureau Bank" description="Credits in the vault are safe when you lose a fight." trail={[{ label: "Bridge", href: "/lobby" }]} />
          <BankClient
            serverNow={Date.now()}
            initial={{
              credits: pilot.credits,
              bank: pilot.creditsBank,
              tokens: pilot.tokens,
              loan: pilot.loanAmount,
              bondAmount: pilot.bondAmount,
              bondRate: pilot.bondRate,
              bondDays: pilot.bondDays,
              bondMaturesAt: pilot.bondMaturesAt?.toISOString() ?? null,
              bondCreatedAt: pilot.bondCreatedAt?.toISOString() ?? null,
              bondLastClaimedAt: pilot.bondLastClaimedAt?.toISOString() ?? null,
              treasury: global?.bankTreasury ?? 0,
              positions: wealthInvestments.map((inv) => ({
                id: inv.id,
                name: inv.name,
                amount: inv.amount,
                rate: inv.rate,
                days: inv.days,
                createdAt: inv.createdAt.toISOString(),
                maturesAt: inv.maturesAt.toISOString(),
                lastClaimedAt: inv.lastClaimedAt.toISOString(),
              })),
              hasLimitlessCard: !!limitlessCard,
            }}
            buyRate={GAME_CONSTANTS.TOKEN_BUY_RATE}
            sellRate={GAME_CONSTANTS.TOKEN_SELL_RATE}
            hasVentureCard={!!ventureCard}
          />
        </div>
      </main>
    </>
  );
}
