import { authOptions } from "@/auth";
import { TopBar } from "@/components/layout/top-bar";
import { PageHeader } from "@/components/ui/page-header";
import { getOrCreatePilotState } from "@/lib/game-state";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { BattleSettingsClient } from "@/components/game/battle-settings-client";

export default async function BattleSettingsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");

  const pilot = await getOrCreatePilotState(session.user.id, session.user.name);

  return (
    <>
      <TopBar session={session} pilot={pilot} />
      <main className="min-h-screen px-3 py-4">
        <div className="mx-auto max-w-4xl space-y-4">
          <PageHeader
            title="Combat settings"
            description="Choose how your pilot fights."
            trail={[{ label: "Bridge", href: "/lobby" }, { label: "Battle", href: "/battle" }]}
          />
          <BattleSettingsClient
            initial={{
              autoHerbs: pilot.autoHerbs,
              hideBattleLogs: pilot.hideBattleLogs,
              battleCooldown: pilot.battleCooldown,
              combatStimUse: pilot.combatStimUse,
              atkSplit: pilot.atkSplit,
              herbs: pilot.herbs,
            }}
            strength={pilot.strength}
          />
        </div>
      </main>
    </>
  );
}
