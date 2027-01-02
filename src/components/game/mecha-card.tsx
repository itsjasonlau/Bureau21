"use client";

import { ActionButton } from "@/components/ui/action-button";
import { HERO_MAX_LEVEL, HERO_TEMPLATES, RARITY_DISPLAY, heroBonusDisplay, heroXpForLevel, type HeroTemplate } from "@/lib/hero-data";
import type { HeroRecord } from "./heroes-client";
import { MechaPortrait } from "./mecha-portrait";

/** "+2.0% attack", in words rather than stat codes. */
export function mechaBonusText(template: HeroTemplate, level: number): string {
  return heroBonusDisplay(template, level).replace("ATK", "attack").replace("DEF", "defence").replace("XP Gain", "XP");
}

interface MechaCardProps {
  record: HeroRecord;
  isSquadFull: boolean;
  isBusy: boolean;
  /** True while any mecha is being changed. */
  isHeld: boolean;
  error: string | null;
  onToggle: (record: HeroRecord, name: string) => void;
  onRelease: (record: HeroRecord, name: string) => void;
}

/** One mecha the pilot owns: what it does, how far it is, and in or out of the squad. */
export function MechaCard({ record, isSquadFull, isBusy, isHeld, error, onToggle, onRelease }: MechaCardProps) {
  const template = record.template ?? HERO_TEMPLATES.find((option) => option.slug === record.heroSlug);
  if (!template) return null;
  const { name, rarity, slug } = template;
  const isTop = record.level >= HERO_MAX_LEVEL;
  const needed = heroXpForLevel(record.level);

  return (
    <li className="flex flex-col gap-3">
      <MechaPortrait slug={slug} rarity={rarity} alt="" size="bay" />
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h3 className="text-[18px] font-semibold leading-tight text-ink">{name}</h3>
          <p className={`rarity-${rarity} rarity-text mt-0.5 text-[14px]`}>{RARITY_DISPLAY[rarity].label}</p>
        </div>
        <div className="shrink-0 text-right tabular-nums">
          <p className="text-[18px] font-semibold leading-tight text-ink">{mechaBonusText(template, record.level)}</p>
          <p className="mt-0.5 text-[14px] text-ink-muted">Level {record.level}, {isTop ? "the highest" : `${record.xp} of ${needed} XP`}</p>
        </div>
      </div>
      <div className="mt-auto flex gap-2">
        {record.active
          ? <ActionButton className="flex-1" onClick={() => onToggle(record, name)} disabled={isHeld && !isBusy} loading={isBusy} aria-label={`Rest ${name}`}>Rest</ActionButton>
          : (
            <>
              <ActionButton className="flex-1" onClick={() => onToggle(record, name)} disabled={isSquadFull || (isHeld && !isBusy)} loading={isBusy} aria-label={isSquadFull ? `Squad full, cannot add ${name}` : `Add ${name} to your squad`}>{isSquadFull ? "Squad full" : "Add to squad"}</ActionButton>
              <ActionButton variant="danger" onClick={() => onRelease(record, name)} disabled={isHeld} aria-label={`Release ${name}`}>Release</ActionButton>
            </>
          )}
      </div>
      {error ? <p role="alert" className="text-[14px] text-danger">{error}</p> : null}
    </li>
  );
}
