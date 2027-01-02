import type { ReactNode } from "react";
import { PilotFigure, pilotColour } from "@/components/game/pilot/pilot-art";
import { PilotStage, type StageMove } from "@/components/game/pilot/pilot-stage";
import type { WornItem } from "@/lib/wardrobe/types";
import styles from "./pilot-bay.module.css";

interface PilotBayProps {
  pilot: { slug: string; worn: readonly WornItem[] };
  /** The one amount that matters here, such as energy or Life Force. */
  label: string;
  left: number;
  max: number;
  note?: ReactNode;
  move?: StageMove;
}

/** The player's pilot in its own gear, over the amount it can spend here. */
export function PilotBay({ pilot, label, left, max, note, move }: PilotBayProps) {
  const share = max > 0 ? Math.min(1, Math.max(0, left / max)) : 0;
  return (
    <div className={styles.bay} style={pilotColour(pilot.slug)}>
      <div className={styles.live}>
        <PilotStage slug={pilot.slug} worn={pilot.worn} move={move} isTurnable>
          <PilotFigure slug={pilot.slug} sizes="(max-width: 1023px) 60vw, 380px" eager />
        </PilotStage>
      </div>
      <div className={styles.meter}>
        <p className="flex items-baseline justify-between gap-3">
          <span className="text-[14px] font-semibold">{label}</span>
          <span className="tabular-nums"><strong className="text-[24px]">{left}</strong> of {max}</span>
        </p>
        <div className={styles.bar}><span style={{ transform: `scaleX(${share})` }} /></div>
        {note ? <p className={styles.note}>{note}</p> : null}
      </div>
    </div>
  );
}
