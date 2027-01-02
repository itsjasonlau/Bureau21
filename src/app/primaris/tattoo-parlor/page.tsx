import { authOptions } from "@/auth";
import { TopBar } from "@/components/layout/top-bar";
import { getOrCreatePilotState } from "@/lib/game-state";
import { buyAppearance, TATTOO_COST } from "@/lib/tattoo-parlor";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { wornBy } from "@/lib/wardrobe/outfit";
import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { TattooGrid } from "@/components/game/tattoo-grid";
import { PixelBanner } from "@/components/layout/pixel-banner";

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
    <>
      <TopBar session={session} pilot={pilot} />
      <main className="min-h-screen px-3 py-4">
        <div className="mx-auto max-w-5xl space-y-3">
          <Breadcrumb items={[{ label: "Primaris", href: "/primaris" }, { label: "Tattoo Parlor" }]} />
          <PixelBanner scene="tattoo-parlor" title="Tattoo Parlor" subtitle="Change which pilot you are." />

          <p className="max-w-[65ch] py-2 text-[15px] leading-relaxed text-ink-muted">
            A new body costs <span className="font-semibold text-warning">{TATTOO_COST} credits</span>. Your gear moves over with you. Only Unit 627 changes how you fight.
          </p>

          <TattooGrid currentSlug={pilot.characterSlug} worn={wornBy(pilot.inventory)} credits={pilot.credits} cost={TATTOO_COST} buy={changeAppearance} />
        </div>
      </main>
    </>
  );
}
