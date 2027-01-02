import { authOptions } from "@/auth";
import { SettingsClient } from "@/components/game/settings-client";
import { TopBar } from "@/components/layout/top-bar";
import { PageFrame } from "@/components/layout/page-frame";
import { NearbyPlaces } from "@/components/ui/nearby-places";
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
      <PageFrame
        title="Settings"
        description="Change your name, your colours and your shortcuts."
        aside={<NearbyPlaces href="/settings" />}
      >
        <SettingsClient
          currentTheme={shownTheme}
          currentQuicklinks={customQuicklinks}
          currentCallsign={pilot.callsign}
        />
      </PageFrame>
    </>
  );
}
