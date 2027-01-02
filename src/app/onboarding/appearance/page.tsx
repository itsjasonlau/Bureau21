import { authOptions } from "@/auth";
import { AppearanceSelector } from "@/components/game/appearance-selector";
import { PAGE_EDGE, PAGE_WIDTH } from "@/components/layout/page-frame";
import { getOrCreatePilotState } from "@/lib/game-state";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";

export default async function AppearanceOnboardingPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) redirect("/");

  const pilot = await getOrCreatePilotState(session.user.id, session.user.name);
  if (!pilot.appearanceNeedsSetup) redirect("/lobby");

  // Email sign-up already asked for the pilot name. Google sign-in did not.
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { hashedPassword: true },
  });
  const askCallsign = !user?.hashedPassword;

  return (
    <main className={`min-h-screen pb-10 pt-6 ${PAGE_EDGE}`}>
      <div className={`${PAGE_WIDTH} space-y-5`}>
        <header>
          <h1 className="font-display text-2xl text-ink sm:text-3xl">Create your pilot</h1>
          <p className="mt-1.5 text-[16px] leading-relaxed text-ink-muted">
            {askCallsign ? "Pick who you play as, then make up a pilot name." : "Pick who you play as."}
          </p>
        </header>
        <AppearanceSelector
          currentSlug={pilot.characterSlug}
          initialCredits={pilot.credits}
          initialSelections={pilot.appearanceSelections}
          initialCallsign={askCallsign ? "" : pilot.callsign}
          setupMode
          askCallsign={askCallsign}
        />
      </div>
    </main>
  );
}
