"use client";

import Image from "next/image";
import { useState, type ReactNode } from "react";
import { PilotFigure, pilotColour } from "@/components/game/pilot/pilot-art";
import { PilotStage } from "@/components/game/pilot/pilot-stage";
import type { WornItem } from "@/lib/wardrobe/types";
import { getStarterCharacter, pilotPortraitSrc, starterCharacters } from "@/lib/starter-characters";
import styles from "./pilot.module.css";

/** What every new pilot is issued. */
const ISSUED: readonly WornItem[] = [
  { name: "Trainee Vest", type: "armor", equipped: true },
  { name: "Standard Baton", type: "weapon", equipped: true },
];

interface PilotPickerProps {
  /** Name of the radio group, for screen readers. */
  label: string;
  selectedSlug: string;
  /** The look the pilot has now, marked in the row. */
  currentSlug?: string;
  /** What the pilot has on. A new pilot wears the issued kit. */
  worn?: readonly WornItem[];
  onSelect: (slug: string) => void;
  /** The picture is the first thing on the page. */
  eager?: boolean;
  /** Price and button, under the description. */
  children?: ReactNode;
}

/** One pilot standing large, and all seven to choose from. */
export function PilotPicker({ label, selectedSlug, currentSlug, worn = ISSUED, onSelect, eager = false, children }: PilotPickerProps) {
  const selected = getStarterCharacter(selectedSlug);
  // Pictures asked for so far. Pointing at a pilot fetches it, so choosing it shows it at once.
  const [wanted, setWanted] = useState<readonly string[]>([selected.slug]);
  const want = (slug: string) => setWanted((current) => (current.includes(slug) ? current : [...current, slug]));
  const shown = wanted.includes(selected.slug) ? wanted : [...wanted, selected.slug];

  return (
    <div className={styles.picker} style={pilotColour(selected.slug)}>
      <div className={styles.pickerStage}>
        <div aria-hidden="true" className={styles.ground} />
        <PilotStage slug={selected.slug} worn={worn} isTurnable className={styles.pickerLive}>
          <div className={styles.stack}>
            {shown.map((slug) => {
              const isShown = slug === selected.slug;
              return (
                <div key={slug} data-shown={isShown} aria-hidden={!isShown}>
                  <PilotFigure slug={slug} sizes="(max-width: 767px) 216px, 460px" eager={eager || slug !== shown[0]} />
                </div>
              );
            })}
          </div>
        </PilotStage>
      </div>
      <div className={styles.details}>
        <div aria-live="polite" aria-atomic="true" className="md:min-h-[9.5rem]">
          <p className="font-display text-3xl font-semibold leading-tight text-ink lg:text-4xl">{selected.name}</p>
          <p className="mt-1 text-[15px] font-semibold text-ink-muted">{selected.title}</p>
          <p className="mt-3 max-w-[48ch] text-[14px] leading-relaxed text-ink-muted">{selected.summary}</p>
        </div>
        <fieldset className="mt-4 min-w-0">
          <legend className="sr-only">{label}</legend>
          <div className={styles.roster}>
            {starterCharacters.map((character) => (
              <label
                key={character.slug}
                className={styles.choice}
                data-checked={character.slug === selected.slug}
                style={pilotColour(character.slug)}
                onPointerEnter={() => want(character.slug)}
              >
                <input
                  type="radio"
                  name="pilot-look"
                  value={character.slug}
                  checked={character.slug === selected.slug}
                  onChange={() => {
                    want(character.slug);
                    onSelect(character.slug);
                  }}
                />
                <Image src={pilotPortraitSrc(character)} alt="" width={128} height={128} sizes="(max-width: 767px) 22vw, 128px" />
                <span className={styles.choiceName}>
                  {character.name}
                  {character.slug === currentSlug ? <span className={styles.choiceTag}>Current</span> : null}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        {starterCharacters.map(({ slug, name, difference }) =>
          difference ? (
            <div key={slug} className="mt-4 border-l-2 border-edge-strong pl-3 text-[13px] leading-relaxed">
              <p className="font-semibold text-ink">
                {name}: {difference.label}
              </p>
              {slug === selected.slug ? <p className="mt-0.5 max-w-[56ch] text-ink-muted">{difference.detail}</p> : null}
            </div>
          ) : null,
        )}
        {children ? <div className="mt-4">{children}</div> : null}
      </div>
    </div>
  );
}
