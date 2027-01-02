import { authOptions } from "@/auth";
import { TopBar } from "@/components/layout/top-bar";
import { PageFrame } from "@/components/layout/page-frame";
import { NearbyPlaces } from "@/components/ui/nearby-places";
import { Panel } from "@/components/ui/panel";
import { Paper } from "@/components/ui/paper";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";

interface PatchNote {
  version: string;
  date: string;
  entries: readonly string[];
}

/** Newest first. */
const PATCH_NOTES: readonly PatchNote[] = [
  {
    version: "0.8.0",
    date: "2027-01-01",
    entries: [
      "Fleets open as a trial season. Ships and land belong to the trial and may be reset when it ends.",
      "All seven pilots have a new look. You keep the one you chose.",
      "Shipyard: smelt ore into alloy and build Clerks, Bailiffs and Inspectors.",
      "Fleet Command: raid pirates, take land in the four inner sectors and defend it against other pilots.",
      "To take land you need one won pirate raid, a verified email and an account at least 3 days old.",
      "Ships lost in battle are gone for good. Every battle leaves a report with both sides' losses.",
      "Pirates attack player land about once a week. You see them coming, so keep a garrison.",
      "Enlarge your dock in steps, and see where you stand in the season standings.",
      "The Bridge shows your next step, your fleet and today's contracts on one page.",
      "Missing a day at the gym now takes one day off your streak instead of resetting it.",
      "Farm staff you cannot pay now rest until you can. They no longer leave.",
      "The daily mecha is now your pick of three, not a random draw.",
      "The Salvage Yard has three items a day to choose from, always for less than the Armory charges.",
      "Fabrication now makes the exact item you choose.",
      "Smuggling shows its pay, its risk and the fine before you start.",
      "Find pilots in Battle by part of their name or by pilot ID.",
      "Some pilots listed perks that never worked. We removed those claims. Only Unit 627 plays differently, and its description says how.",
    ],
  },
  {
    version: "0.7.0",
    date: "2027-01-01",
    entries: ["The Casino and the Underbelly have closed."],
  },
  {
    version: "0.6.0",
    date: "2026-03-21",
    entries: [
      "The Station page opens, with places that unlock as you go.",
      "Gear Room: put on, take off and throw away your items.",
      "Syndicate Row: start or join a group and see its treasury.",
      "QuickPosts: private messages between pilots.",
      "Account: your details and your numbers on one page.",
      "This page of updates.",
    ],
  },
  {
    version: "0.5.0",
    date: "2026-03-20",
    entries: [
      "Boards: post by subject.",
      "Live chat for everyone.",
      "Bazaar: see your items and what other pilots are finding.",
      "The Bridge has a shortcut to your House.",
    ],
  },
  {
    version: "0.4.0",
    date: "2026-03-19",
    entries: [
      "Battle: fight five computer opponents, from the Scrap Drone to the Syndicate Hunter.",
      "Gym: five kinds of training, with a bonus for coming back every day.",
      "Bank: swap credits and Sovereigns.",
      "Armory: buy gear in three tiers.",
      "House: your pilot, stats, gear and past battles.",
    ],
  },
  {
    version: "0.3.0",
    date: "2026-03-18",
    entries: [
      "Pilots have battle stats: strength, speed, endurance, panic and confidence.",
      "The gym counts your streak.",
      "Sovereigns, a second kind of money.",
      "Battle results are saved.",
      "Critical hits, and gear that counts in a fight.",
    ],
  },
  {
    version: "0.2.0",
    date: "2026-03-15",
    entries: [
      "Six things to do: patrol, repair, mine, scan, refuel and jump.",
      "14 items to find on patrols, scans and mining trips. Wear one of each type.",
      "Three missions at a time. A new one comes when you finish one.",
      "A leaderboard for level, XP and credits.",
    ],
  },
  {
    version: "0.1.0",
    date: "2026-03-10",
    entries: ["Sign in with an email and password, or with Google."],
  },
];

const DATE = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });

const [LATEST, ...OLDER] = PATCH_NOTES;

export default async function UpdatesPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");

  return (
    <>
      <TopBar session={session} />
      <PageFrame
        title="Updates"
        description="What changed in the game, newest first."
        aside={<NearbyPlaces href="/updates" />}
      >
        <Paper subject="Latest update">
          <h2 className="text-[22px] font-semibold"><time dateTime={LATEST.date}>{DATE.format(new Date(LATEST.date))}</time></h2>
          <p className="text-[14px] text-[rgb(var(--t-paper-faint))]">Version {LATEST.version}</p>
          <Entries entries={LATEST.entries} className="mt-3" />
        </Paper>
        <Panel padding="none">
          <h2 className="px-4 pt-4 text-[18px] font-semibold text-ink">Earlier updates</h2>
          <ol className="divide-y divide-edge">
            {OLDER.map((note) => (
              <li key={note.version} className="grid gap-x-6 gap-y-2 p-4 sm:grid-cols-[11rem_minmax(0,1fr)]">
                <div>
                  <h3 className="text-[16px] font-semibold text-ink"><time dateTime={note.date}>{DATE.format(new Date(note.date))}</time></h3>
                  <p className="text-[14px] text-ink-muted">Version {note.version}</p>
                </div>
                <Entries entries={note.entries} className="text-ink-muted" />
              </li>
            ))}
          </ol>
        </Panel>
      </PageFrame>
    </>
  );
}

function Entries({ entries, className }: { entries: readonly string[]; className: string }) {
  return (
    <ul className={`list-disc space-y-2 pl-5 text-[15px] leading-relaxed ${className}`}>
      {entries.map((entry) => <li key={entry}>{entry}</li>)}
    </ul>
  );
}
