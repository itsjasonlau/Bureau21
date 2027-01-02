"use client";

import type { ReactNode } from "react";
import { PilotFigure, pilotColour } from "@/components/game/pilot/pilot-art";
import { PilotStage } from "@/components/game/pilot/pilot-stage";
import pilotStyles from "@/components/game/pilot/pilot.module.css";
import { cx } from "@/components/ui/cx";
import { itemRank } from "@/lib/wardrobe/picture";
import { GEAR_SLOTS, isWearable, loadout, SLOT_NAMES, type FightNumbers, type GearItem } from "@/lib/wardrobe/try-on";
import styles from "./gear.module.css";
import { ItemPicture } from "./item-picture";

interface FittingRoomProps {
  slug: string;
  /** What is really equipped, for the slots. */
  owned: readonly GearItem[];
  /** What the pilot shows now, with the picked item on. */
  shown: readonly GearItem[];
  now: FightNumbers;
  next: FightNumbers;
  selectedId: string | null;
  onSlot: (item: GearItem) => void;
  /** The picked item and what can be done with it. */
  detail: ReactNode;
  /** The shelf. */
  children: ReactNode;
}

function Strength({ label, now, next }: { label: string; now: number; next: number }) {
  const change = next - now;
  return (
    <div className={styles.number}>
      <dt>{label}</dt>
      <dd>
        {next}
        {change === 0 ? null : (
          <span className={change > 0 ? styles.better : styles.worse}>
            {change > 0 ? `+${change}` : change}
          </span>
        )}
      </dd>
    </div>
  );
}

/** The pilot on the left trying things on, the shelf on the right. */
export function FittingRoom({ slug, owned, shown, now, next, selectedId, onSlot, detail, children }: FittingRoomProps) {
  const worn = loadout(owned);
  return (
    <div className={styles.room}>
      <section aria-label="Your pilot" className={styles.booth} style={pilotColour(slug)}>
        <div className={styles.mirror}>
          <div aria-hidden="true" className={pilotStyles.ground} />
          <PilotStage slug={slug} worn={shown} isTurnable>
            <PilotFigure slug={slug} sizes="(max-width: 1023px) 200px, 400px" eager />
          </PilotStage>
          <ul className={styles.slots} aria-label="Equipped">
            {GEAR_SLOTS.map((slot) => {
              const item = worn[slot];
              return (
                <li key={slot}>
                  {item ? (
                    <button type="button" className={styles.slot} aria-pressed={item.id === selectedId} onClick={() => onSlot(item)} title={item.name}>
                      <ItemPicture name={item.name} type={item.type} tier={item.tier} />
                      <span className="sr-only">{`${SLOT_NAMES[slot]}: ${item.name}`}</span>
                    </button>
                  ) : (
                    <span className={cx(styles.slot, styles.empty)}>{SLOT_NAMES[slot]}</span>
                  )}
                </li>
              );
            })}
          </ul>
          <dl className={styles.numbers}>
            <Strength label="Attack" now={now.atk} next={next.atk} />
            <Strength label="Defence" now={now.def} next={next.def} />
          </dl>
        </div>
        <div className={styles.detail}>{detail}</div>
      </section>
      <div className={styles.shelf}>{children}</div>
    </div>
  );
}

interface TabsProps<T extends string> {
  label: string;
  tabs: readonly { id: T; label: string; count: number }[];
  current: T;
  onChange: (tab: T) => void;
}

export function ShelfFilter<T extends string>({ label, tabs, current, onChange }: TabsProps<T>) {
  return (
    <div role="group" aria-label={label} className={styles.filters}>
      {tabs.map(({ id, label: name, count }) => (
        <button key={id} type="button" aria-pressed={id === current} className={styles.filter} onClick={() => onChange(id)}>
          {name} <span>{count}</span>
        </button>
      ))}
    </div>
  );
}

interface TileProps {
  item: Pick<GearItem, "name" | "type" | "tier">;
  caption: string;
  price?: string;
  mark?: string;
  isSelected: boolean;
  isDimmed?: boolean;
  onSelect: () => void;
}

export function GearTile({ item, caption, price, mark, isSelected, isDimmed = false, onSelect }: TileProps) {
  return (
    <li>
      <button type="button" className={styles.tile} aria-pressed={isSelected} data-dimmed={isDimmed} onClick={onSelect}>
        <ItemPicture name={item.name} type={item.type} tier={item.tier} />
        <span className={styles.tileText}>
          <span className={styles.tileName}>{item.name}</span>
          <span className={styles.tileCaption}>{caption}</span>
          {price ? <span className={styles.tilePrice}>{price}</span> : null}
        </span>
        {mark ? <span className={styles.mark}>{mark}</span> : null}
      </button>
    </li>
  );
}

export function Shelf({ children }: { children: ReactNode }) {
  return <ul className={styles.tiles}>{children}</ul>;
}

interface DetailProps {
  item: Pick<GearItem, "name" | "type" | "tier"> | null;
  /** Shown while nothing is picked. */
  hint: string;
  effect?: string;
  /** What just happened, read out to screen readers. */
  message: { text: string; isError: boolean } | null;
  children?: ReactNode;
}

export function ItemDetail({ item, hint, effect, message, children }: DetailProps) {
  return (
    <>
      {item ? (
        <div className="min-w-0">
          <h2 className={styles.detailName}>{item.name}</h2>
          <p className={styles.detailRank}>{`${itemRank(item.name, item.type, item.tier)} ${isWearable(item.type) ? item.type : "item"}`}</p>
          {effect ? <p className={styles.detailEffect}>{effect}</p> : null}
        </div>
      ) : (
        <p className={styles.hint}>{hint}</p>
      )}
      {children ? <div className={styles.actions}>{children}</div> : null}
      <p role="status" className={cx(styles.message, message?.isError && styles.worse)}>{message?.text}</p>
    </>
  );
}
