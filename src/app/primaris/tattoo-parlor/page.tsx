import { authOptions } from "@/auth";
import { PrimarisPlace } from "@/components/game/errand/primaris-place";
import { getOrCreatePilotState } from "@/lib/game-state";
import { buyAppearance, TATTOO_COST } from "@/lib/tattoo-parlor";
import { wornBy } from "@/lib/wardrobe/outfit";
import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { TattooGrid } from "@/components/game/tattoo-grid";

export default async function TattooParlor() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");
  const pilot = await getOrCreatePilotState(session.user.id, session.user.name, { inventory: true });

  async function changeAppearance(slug: string): Promise<boolean> {
    "use server";
    const sess = await getServerSession(authOptions);
    if (!sess?.user?.id) return false;
    const changed = await buyAppearance(sess.user.id, String(slug));

    // Refresh either way, so a refused change shows the pilot's current credits.
    revalidatePath("/primaris/tattoo-parlor");
    return changed;
  }

  return (
    <PrimarisPlace href="/primaris/tattoo-parlor" session={session} pilot={pilot} title="Tattoo Parlor" description={`Change which pilot you are for ${TATTOO_COST} credits. You keep all your gear.`} isWide>
      <TattooGrid currentSlug={pilot.characterSlug} worn={wornBy(pilot.inventory)} credits={pilot.credits} cost={TATTOO_COST} buy={changeAppearance} />
    </PrimarisPlace>
  );
}
