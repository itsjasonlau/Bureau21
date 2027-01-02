import { authOptions } from "@/auth";
import { PrimarisPlace } from "@/components/game/errand/primaris-place";
import { InfoBrokerClient } from "@/components/game/info-broker-client";
import { getOrCreatePilotState } from "@/lib/game-state";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";

export default async function InfoBrokerPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");
  const pilot = await getOrCreatePilotState(session.user.id, session.user.name);

  return (
    <PrimarisPlace href="/primaris/info-broker" session={session} pilot={pilot} title="Info Broker" description="Buy the full stats of another pilot.">
      <InfoBrokerClient credits={pilot.credits} />
    </PrimarisPlace>
  );
}
