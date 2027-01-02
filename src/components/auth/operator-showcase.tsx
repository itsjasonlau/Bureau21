import Image from "next/image";
import type { CSSProperties } from "react";
import { PilotFigure } from "@/components/game/pilot/pilot-art";
import { pilotPortraitSrc, starterCharacters } from "@/lib/starter-characters";
import styles from "./operator-showcase.module.css";

interface OperatorShowcaseProps {
  selected: number;
  onSelect: (index: number) => void;
}

/** One pilot standing large, and all seven to look at. */
export function OperatorShowcase({ selected, onSelect }: OperatorShowcaseProps) {
  const pilot = starterCharacters[selected];
  return (
    <section className={styles.showcase} aria-labelledby="pilots-title" style={{ "--pilot": pilot.glow } as CSSProperties}>
      <div>
        <h2 id="pilots-title">Seven pilots to choose from</h2>
        <p>You pick yours right after you sign up. A new look later costs 100 credits, the money you earn in the game.</p>
        <div className={styles.roster} role="group" aria-label="Look at a pilot">
          {starterCharacters.map((character, index) => (
            <button
              key={character.slug}
              type="button"
              aria-pressed={selected === index}
              onClick={() => onSelect(index)}
              style={{ "--swatch": character.glow } as CSSProperties}
            >
              <Image src={pilotPortraitSrc(character)} alt="" width={128} height={128} sizes="(max-width: 760px) 22vw, 124px" draggable={false} />
              {character.name}
            </button>
          ))}
        </div>
      </div>
      <div className={styles.stage}>
        <div key={pilot.slug} className={styles.figure}>
          <PilotFigure slug={pilot.slug} sizes="(max-width: 760px) 300px, 440px" />
        </div>
      </div>
    </section>
  );
}
