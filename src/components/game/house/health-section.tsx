import type { PilotState } from "@prisma/client";
import Link from "next/link";
import { HerbUseButton } from "@/components/game/herb-use-button";
import { Meter } from "@/components/game/house/meter";
import { actionButtonClass } from "@/components/ui/action-button";
import { Panel } from "@/components/ui/panel";
import { SectionHeader } from "@/components/ui/section-header";
import { StatList } from "@/components/ui/stat-list";
import { calculateMotivationRegen, GAME_CONSTANTS, getConfidenceCap, xpForLevel } from "@/lib/constants";
import { displayMaxLifeForce, FUEL_CAP, HULL_CAP } from "@/lib/vitals";

const statFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });

const days = (count: number) => `${count} ${count === 1 ? "day" : "days"}`;

function statRows(pilot: PilotState) {
  const attackWait = Math.max(GAME_CONSTANTS.PVP_MIN_DEFENDER_COOLDOWN_MINUTES, pilot.battleCooldown);
  return [
    { label: "Strength", value: statFormat.format(pilot.strength) },
    { label: "Speed", value: statFormat.format(pilot.speed) },
    { label: "Endurance", value: statFormat.format(pilot.endurance) },
    { label: "Confidence", value: `${statFormat.format(pilot.confidence)} of ${getConfidenceCap(pilot.characterSlug)}` },
    { label: "Panic", value: statFormat.format(pilot.panic) },
    { label: "Strength used for attack", value: `${pilot.atkSplit}%` },
    { label: "Others can attack you every", value: `${attackWait} ${attackWait === 1 ? "minute" : "minutes"}` },
    { label: "Gym streak", value: days(pilot.gymStreak) },
  ];
}

export function HealthSection({ pilot }: { pilot: PilotState }) {
  const maxLifeForce = displayMaxLifeForce(pilot);
  const motivationCap = GAME_CONSTANTS.MOTIVATION_CAP_FREE;
  return (
    <Panel padding="lg">
      <SectionHeader
        title="Health and stats"
        className="mb-4 items-center"
        action={<Link href="/gym" className={actionButtonClass({ size: "sm" })}>Train at the Gym</Link>}
      />
      <div className="grid gap-x-12 gap-y-6 lg:grid-cols-2">
        <div className="space-y-4">
          <Meter label="Life Force" value={pilot.lifeForce} max={maxLifeForce} tone="success" />
          <HerbUseButton initialHerbs={pilot.herbs ?? 0} initialLf={pilot.lifeForce} maxLf={maxLifeForce} />
          <Meter label="Motivation" value={calculateMotivationRegen(pilot.lastMotivationAt, pilot.motivation, motivationCap)} max={motivationCap} tone="warning" />
          <Meter label={`XP to level ${pilot.level + 1}`} value={pilot.xp} max={xpForLevel(pilot.level)} />
          <Meter label="Ship fuel" value={pilot.fuel} max={FUEL_CAP} />
          <Meter label="Ship hull" value={pilot.hull} max={HULL_CAP} />
        </div>
        <StatList rows={statRows(pilot)} className="lg:-mt-2" />
      </div>
    </Panel>
  );
}
