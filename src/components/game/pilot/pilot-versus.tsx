import { PilotFigure, pilotColour } from "@/components/game/pilot/pilot-art";
import { PilotStage } from "@/components/game/pilot/pilot-stage";
import type { WornItem } from "@/lib/wardrobe/types";
import styles from "./pilot.module.css";

interface Side {
  callsign: string;
  slug: string;
  worn: readonly WornItem[];
}

interface PilotVersusProps {
  you: Side;
  rival: Side;
  /** Leave out while the fight is still being told. */
  winner?: "you" | "rival";
}

/** Both pilots, face to face. The beaten one turns grey once the result is known. */
export function PilotVersus({ you, rival, winner }: PilotVersusProps) {
  const sides = [
    { ...you, key: "you" as const },
    { ...rival, key: "rival" as const },
  ];
  return (
    <div className={styles.versus}>
      {sides.map(({ key, callsign, slug, worn }) => (
        <div key={key} className={styles.side} style={pilotColour(slug)}>
          <div aria-hidden="true" className={styles.ground} />
          <div className={styles.sideLive}>
            <PilotStage
              slug={slug}
              worn={worn}
              isMirrored={key === "rival"}
              isCheering={winner === key}
              className={winner !== undefined && winner !== key ? styles.beatenLive : undefined}
            >
              <PilotFigure slug={slug} sizes="(max-width: 480px) 45vw, 210px" mirrored={key === "rival"} />
            </PilotStage>
          </div>
          <p className={styles.sideName}>{callsign}</p>
        </div>
      ))}
    </div>
  );
}
