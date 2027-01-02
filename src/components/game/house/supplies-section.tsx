import type { PilotState } from "@prisma/client";
import Link from "next/link";
import { actionButtonClass } from "@/components/ui/action-button";
import { Panel } from "@/components/ui/panel";
import { SectionHeader } from "@/components/ui/section-header";
import { StatList } from "@/components/ui/stat-list";
import { formatNumber } from "@/lib/fleet-view/format";

/** Sovereigns are violet across the game. Daylight takes a darker shade so they stay readable. */
const SOVEREIGN_TEXT = "text-purple-300 [[data-theme=light]_&]:text-purple-700";

export function SuppliesSection({ pilot }: { pilot: PilotState }) {
  return (
    <Panel padding="lg">
      <SectionHeader
        title="Money and supplies"
        className="mb-3 items-center"
        action={<Link href="/bank" className={actionButtonClass({ size: "sm" })}>Go to Bank</Link>}
      />
      <StatList
        rows={[
          { label: "Credits", value: formatNumber(pilot.credits), tone: "warning" },
          { label: "Sovereigns", value: <span className={SOVEREIGN_TEXT}>{formatNumber(pilot.tokens)}</span> },
          { label: "Ore", value: formatNumber(pilot.ore) },
          { label: "Blue Herbs", value: formatNumber(pilot.herbs ?? 0) },
          { label: "Current sector", value: pilot.currentSector },
        ]}
      />
    </Panel>
  );
}
