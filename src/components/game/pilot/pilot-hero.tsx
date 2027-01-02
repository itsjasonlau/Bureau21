import type { ReactNode } from "react";
import { PilotFigure, pilotColour } from "@/components/game/pilot/pilot-art";
import { PilotStage } from "@/components/game/pilot/pilot-stage";
import { getStarterCharacter } from "@/lib/starter-characters";
import type { WornItem } from "@/lib/wardrobe/types";
import styles from "./pilot.module.css";

interface PilotHeroProps {
  slug: string;
  callsign: string;
  worn: readonly WornItem[];
  online?: boolean;
  facts: readonly { label: string; value: ReactNode }[];
  children?: ReactNode;
}

/** Who this pilot is: the character standing, the name and the facts beside it. */
export function PilotHero({ slug, callsign, worn, online = false, facts, children }: PilotHeroProps) {
  const character = getStarterCharacter(slug);
  return (
    <section aria-label={callsign} className={styles.hero} style={pilotColour(slug)}>
      <div className={styles.heroStage}>
        <div aria-hidden="true" className={styles.ground} />
        <PilotStage slug={slug} worn={worn} isTurnable className={styles.heroLive}>
          <PilotFigure slug={slug} sizes="(max-width: 767px) 232px, 330px" eager />
        </PilotStage>
      </div>
      <div className={styles.heroPanel}>
        <p className="font-display text-2xl font-semibold leading-tight text-ink [overflow-wrap:anywhere] lg:text-3xl">{callsign}</p>
        <p className="mt-1 text-[14px] text-ink-muted">
          {character.title}
          {online ? <span className="ml-2 font-semibold text-success">Online</span> : null}
        </p>
        <p className="mt-3 max-w-[52ch] text-[13px] leading-relaxed text-ink-muted">{character.summary}</p>
        <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 border-t border-edge pt-4 sm:grid-cols-3">
          {facts.map(({ label, value }) => (
            <div key={label} className="min-w-0">
              <dt className="text-[12px] text-ink-faint">{label}</dt>
              <dd className="break-words text-[14px] font-semibold capitalize text-ink">{value}</dd>
            </div>
          ))}
        </dl>
        {children}
      </div>
    </section>
  );
}
