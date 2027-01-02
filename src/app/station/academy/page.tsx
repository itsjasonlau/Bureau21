import { authOptions } from "@/auth";
import { AcademyClient } from "@/components/game/academy-client";
import { TopBar } from "@/components/layout/top-bar";
import { PageFrame } from "@/components/layout/page-frame";
import { NearbyPlaces } from "@/components/ui/nearby-places";
import { getCombatBonuses } from "@/lib/constants";
import { getOrCreatePilotState } from "@/lib/game-state";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";

export default async function AcademyPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");

  const pilot = await getOrCreatePilotState(session.user.id, session.user.name, { inventory: true });
  const { weaponBonus, armorBonus } = getCombatBonuses(pilot.inventory);

  return (
    <>
      <TopBar session={session} pilot={pilot} />
      <PageFrame
        title="The Academy"
        description="Choose how you fight, and learn what each stat does."
        under={[{ label: "Station", href: "/station" }]}
        aside={<NearbyPlaces href="/station/academy" since={pilot.createdAt} />}
      >
        <AcademyClient strength={pilot.strength} split={pilot.atkSplit} weaponBonus={weaponBonus} armorBonus={armorBonus} level={pilot.level} />
      </PageFrame>
    </>
  );
}
