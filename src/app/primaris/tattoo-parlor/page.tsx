import { authOptions } from "@/auth";
import { TopBar } from "@/components/layout/top-bar";
import { getOrCreatePilotState } from "@/lib/game-state";
import { starterCharacters } from "@/lib/starter-characters";
import { buyAppearance, TATTOO_COST } from "@/lib/tattoo-parlor";
import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";
import Link from "next/link";
import { redirect } from "next/navigation";
import { TattooGrid } from "@/components/game/tattoo-grid";
import { PixelBanner } from "@/components/layout/pixel-banner";

export default async function TattooParlor() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");
  const pilot = await getOrCreatePilotState(session.user.id, session.user.name);

  const currentChar = starterCharacters.find((c) => c.slug === pilot.characterSlug);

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
      <main className="min-h-screen bg-black px-3 py-4">
        <div className="mx-auto max-w-3xl space-y-3">
          <div className="flex items-center gap-2 rounded-md border border-slate-800 bg-[#0a0d11] px-4 py-2.5">
            <Link href="/primaris" className="text-[11px] text-slate-500 hover:text-cyan-300">← Primaris</Link>
            <span className="text-slate-700">/</span>
            <span className="text-[11px] text-pink-400">Tattoo Parlor</span>
          </div>
          <PixelBanner scene="tattoo-parlor" title="Tattoo Parlor" subtitle="Customize your pilot's appearance and flair." />

          <div className="rounded-md border border-slate-800 bg-[#0a0d11] p-4">
            <p className="text-[12px] text-slate-400">
              Want a new look? The Tattoo Parlor can reshape your entire chassis. Each transformation costs{" "}
              <span className="text-amber-300">{TATTOO_COST} credits</span>. Your
              look does not change how you fight, except that Unit 627 can grow Confidence to 100 instead of 50.
            </p>
            <p className="mt-2 text-[11px] text-slate-500">
              Current appearance: <span className="font-bold text-cyan-300">{currentChar?.name || pilot.characterSlug}</span>
              {currentChar && <span className="text-slate-400">, {currentChar.title}</span>}
            </p>
          </div>

          <TattooGrid currentSlug={pilot.characterSlug} credits={pilot.credits} cost={TATTOO_COST} buy={changeAppearance} />
        </div>
      </main>
    </>
  );
}
