import { authOptions } from "@/auth";
import { TopBar } from "@/components/layout/top-bar";
import { PageFrame } from "@/components/layout/page-frame";
import { NearbyPlaces } from "@/components/ui/nearby-places";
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
      <PageFrame
        title="Combat settings"
        description="Choose how your pilot fights."
        under={[{ label: "Battle", href: "/battle" }]}
        aside={<NearbyPlaces href="/battle/settings" />}
      >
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
      </PageFrame>
    </>
  );
}
