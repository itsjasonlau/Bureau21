import { authOptions } from "@/auth";
import { FightPitClient } from "@/components/game/fight-pit-client";
import { TopBar } from "@/components/layout/top-bar";
import { PageFrame } from "@/components/layout/page-frame";
import { loadPilotForPlay } from "@/lib/pilot-sync";
import { regenMotivation } from "@/lib/vitals";
import { wornBy } from "@/lib/wardrobe/outfit";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";

export default async function FightPitPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");
  const pilot = await loadPilotForPlay(session.user.id, session.user.name, { inventory: true });

  return (
    <>
      <TopBar session={session} pilot={pilot} />
      <PageFrame
        title="Fight Pit"
        description="Pay to fight a computer pilot near your level. Win and you keep the prize."
        under={[{ label: "Primaris", href: "/primaris" }]}
      >
        <FightPitClient
          you={{ callsign: pilot.callsign, slug: pilot.characterSlug, worn: wornBy(pilot.inventory) }}
          initial={{ credits: pilot.credits, lifeForce: pilot.lifeForce, motivation: regenMotivation(pilot, new Date()).motivation, level: pilot.level }}
        />
      </PageFrame>
    </>
  );
}
