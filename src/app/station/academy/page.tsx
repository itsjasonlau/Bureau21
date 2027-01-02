import { authOptions } from "@/auth";
import { AcademyClient } from "@/components/game/academy-client";
import { TopBar } from "@/components/layout/top-bar";
import { PageHeader } from "@/components/ui/page-header";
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
      <main className="min-h-screen px-3 py-4">
        <div className="mx-auto max-w-4xl space-y-4">
          <PageHeader title="The Academy" description="Choose how you fight, and learn what each stat does." trail={[{ label: "Bridge", href: "/lobby" }, { label: "Station", href: "/station" }]} />
          <AcademyClient strength={pilot.strength} split={pilot.atkSplit} weaponBonus={weaponBonus} armorBonus={armorBonus} level={pilot.level} />
        </div>
      </main>
    </>
  );
}
