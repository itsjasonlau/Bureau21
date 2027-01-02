import { authOptions } from "@/auth";
import { SettingsClient } from "@/components/game/settings-client";
import { TopBar } from "@/components/layout/top-bar";
import { PageHeader } from "@/components/ui/page-header";
import { getOrCreatePilotState } from "@/lib/game-state";
import { getServerSession } from "next-auth";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export default async function SettingsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");

  const pilot = await getOrCreatePilotState(session.user.id, session.user.name);

  const pilotAny = pilot as Record<string, unknown>;
  let customQuicklinks: { href: string; label: string }[] = [];
  try {
    customQuicklinks = JSON.parse((pilotAny.customQuicklinks as string) ?? "[]");
  } catch {
    customQuicklinks = [];
  }

  // The root layout draws from this cookie, so it is the theme on screen. The
  // saved one can differ on a second device.
  const shownTheme = (await cookies()).get("bureau21-theme")?.value ?? "original";

  return (
    <>
      <TopBar session={session} pilot={pilot} />
      <main className="min-h-screen px-3 py-4">
        <div className="mx-auto max-w-4xl space-y-4">
          <PageHeader title="Settings" description="Change your name, your colours and your shortcuts." trail={[{ label: "Bridge", href: "/lobby" }]} />
          <SettingsClient
            currentTheme={shownTheme}
            currentQuicklinks={customQuicklinks}
            currentCallsign={pilot.callsign}
          />
        </div>
      </main>
    </>
  );
}
