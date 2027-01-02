import Link from "next/link";
import { PilotFigure, pilotColour } from "@/components/game/pilot/pilot-art";
import { PilotStage } from "@/components/game/pilot/pilot-stage";
import type { WornItem } from "@/lib/wardrobe/types";
import styles from "@/components/game/pilot/pilot.module.css";
import { cx } from "@/components/ui/cx";
import { getStarterCharacter } from "@/lib/starter-characters";

/** Who you are, and the way to your character sheet. */
export function PilotCard({ callsign, characterSlug, level, worn }: { callsign: string; characterSlug: string; level: number; worn: readonly WornItem[] }) {
  return (
    <Link href="/house" className={styles.card} style={pilotColour(characterSlug)}>
      <span aria-hidden="true" className={cx(styles.ground, styles.cardGround)} />
      <span className={styles.cardText}>
        <span className="block text-lg font-semibold leading-tight [overflow-wrap:anywhere]">{callsign}</span>
        <span className="mt-1 block text-[13px] text-[#c3d1d2]">
          Level {level} {getStarterCharacter(characterSlug).title}
        </span>
        <span className="mt-3 block text-[13px] font-semibold underline underline-offset-4">Character sheet</span>
      </span>
      <span className={styles.cardLive}>
        <PilotStage slug={characterSlug} worn={worn}>
          <PilotFigure slug={characterSlug} sizes="160px" decorative />
        </PilotStage>
      </span>
    </Link>
  );
}
