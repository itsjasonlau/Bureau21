import { authOptions } from "@/auth";
import { TopBar } from "@/components/layout/top-bar";
import { PageHeader } from "@/components/ui/page-header";
import { Paper } from "@/components/ui/paper";
import { PlaceList, type Place } from "@/components/ui/place-list";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";

const PLACES: readonly Place[] = [
  { name: "Gym", href: "/gym", does: "Train strength, speed, endurance and panic" },
  { name: "Simulator", href: "/battle/simulator", does: "Practise against a hologram. You cannot get hurt" },
  { name: "Fight Pit", href: "/primaris/fight-pit", does: "Fight a computer pilot for credits. The damage is real" },
  { name: "Battle", href: "/battle", does: "Fight other players" },
  { name: "The Academy", href: "/station/academy", does: "Choose how you split attack and defence" },
];

const STATS: readonly { name: string; does: string }[] = [
  { name: "Strength", does: "You hit harder and take less damage. Your attack and defence split decides how much goes to each." },
  { name: "Speed", does: "You strike first and dodge more." },
  { name: "Confidence", does: "More of your hits are critical." },
  { name: "Panic", does: "The lower it is, the fewer critical hits land on you." },
  { name: "Endurance", does: "More gym energy each day. It does nothing in a fight." },
];

export default async function TrainingGroundsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");

  return (
    <>
      <TopBar session={session} />
      <main className="min-h-screen px-3 py-4">
        <div className="mx-auto max-w-4xl space-y-6">
          <PageHeader title="Training Grounds" description="What each stat does, and where to train and fight." trail={[{ label: "Bridge", href: "/lobby" }, { label: "Primaris", href: "/primaris" }]} />
          <div className="grid items-start gap-x-8 gap-y-6 md:grid-cols-2">
            <Paper form="Form 2" subject="What your stats do">
              <dl className="divide-y divide-[rgb(var(--t-paper-edge))]">
                {STATS.map(({ name, does }) => (
                  <div key={name} className="py-3 first:pt-0 last:pb-0">
                    <dt className="text-[16px] font-semibold">{name}</dt>
                    <dd className="text-[14px]">{does}</dd>
                  </div>
                ))}
              </dl>
            </Paper>
            <PlaceList places={PLACES} />
          </div>
        </div>
      </main>
    </>
  );
}
