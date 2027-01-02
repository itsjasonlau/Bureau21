"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { SheetNote } from "@/components/game/sheet/sheet-parts";
import sheet from "@/components/game/sheet/sheet.module.css";
import { ActionButton, actionButtonClass } from "@/components/ui/action-button";
import { cx } from "@/components/ui/cx";
import { Panel } from "@/components/ui/panel";
import { Paper } from "@/components/ui/paper";
import { PANIC_BALANCE, PVP_COMBAT } from "@/lib/balance";
import { GAME_CONSTANTS, calculateATK, calculateDEF, clampAtkSplit } from "@/lib/constants";

interface Props { strength: number; split: number; weaponBonus: number; armorBonus: number; level: number }

const SPLIT_STEP = 5;
const NEW_PILOT_LEVEL = 5;
const percent = (share: number) => `${Math.round(share * 1000) / 10}%`;
const TOP_DODGE_LEAD = PVP_COMBAT.DODGE_MAX / PVP_COMBAT.DODGE_PER_SPEED_RATIO;

/** Every number here is read from the fight rules, so the guide cannot drift from them. */
const STATS: readonly { name: string; does: string }[] = [
  { name: "Strength", does: "Feeds your attack and your defence. Train it at the gym." },
  { name: "Speed", does: `The faster pilot hits first. You dodge ${percent(PVP_COMBAT.DODGE_PER_SPEED_RATIO)} of hits from someone just as fast, and up to ${percent(PVP_COMBAT.DODGE_MAX)} once you are ${TOP_DODGE_LEAD.toFixed(1)} times as fast.` },
  { name: "Critical hits", does: `These do ${PVP_COMBAT.CRIT_MULTIPLIER} times the damage. Every hit that lands has at least a ${percent(PVP_COMBAT.BASE_CRIT_CHANCE)} chance to be one.` },
  { name: "Confidence", does: `Gives you up to ${percent(PVP_COMBAT.CONFIDENCE_CRIT_MAX)} more critical hits when it is full. Stat points raise it for good. What you gain or lose by fighting goes back at midnight, Hong Kong time.` },
  { name: "Panic", does: `Each point makes critical hits on you ${percent(PVP_COMBAT.PANIC_CRIT_PER_POINT)} more likely, up to ${percent(PVP_COMBAT.PANIC_CRIT_MAX)}. You gain ${PANIC_BALANCE.PER_LOSS} when you lose to a pilot or in the Fight Pit. Gym training brings it down.` },
  { name: "Life Force", does: `At 0 you are knocked out. You get 1 back every 2 minutes, or up to ${GAME_CONSTANTS.BLUE_HERB_REVIVE_LF} at once from a Blue Herb.` },
  { name: "Level", does: `You do ${percent(PVP_COMBAT.LEVEL_EDGE_PER_LEVEL)} more damage for each level you are above the other pilot, up to ${percent(PVP_COMBAT.LEVEL_EDGE_MAX)}. If they are above you, you do less in the same way.` },
  { name: "Gear", does: "What you wear adds straight to attack or defence. Your split does not change it." },
];

export function AcademyClient({ strength, split: initialSplit, weaponBonus, armorBonus, level }: Props) {
  const [split, setSplit] = useState(clampAtkSplit(initialSplit));
  return (
    <div className="space-y-4">
      <StyleSheet strength={strength} weaponBonus={weaponBonus} armorBonus={armorBonus} level={level} initialSplit={clampAtkSplit(initialSplit)} split={split} onSplit={setSplit} />
      <Panel>
        <h2 className="text-[18px] font-semibold text-ink">What each stat does in a fight</h2>
        <dl className="mt-2 divide-y divide-edge">
          {STATS.map(({ name, does }) => (
            <div key={name} className="py-3 last:pb-0 sm:grid sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-4">
              <dt className="text-[16px] font-semibold text-ink">{name}</dt>
              <dd className="mt-0.5 max-w-[65ch] text-[16px] leading-relaxed text-ink-muted sm:mt-0">{does}</dd>
            </div>
          ))}
        </dl>
      </Panel>
      <WhatIf split={split} strength={strength} weaponBonus={weaponBonus} armorBonus={armorBonus} />
    </div>
  );
}

interface StyleSheetProps extends Omit<Props, "split"> { initialSplit: number; split: number; onSplit: (split: number) => void }

/** The one thing to decide here: how much strength goes to attack. */
function StyleSheet({ strength, weaponBonus, armorBonus, level, initialSplit, split, onSplit }: StyleSheetProps) {
  const id = useId();
  const [saved, setSaved] = useState(initialSplit);
  const [isSaving, setIsSaving] = useState(false);
  const [hasSaved, setHasSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Battle settings allow any whole number, which a step of 5 would show wrong.
  const step = saved % SPLIT_STEP === 0 ? SPLIT_STEP : 1;

  async function save() {
    setIsSaving(true);
    setError(null);
    setHasSaved(false);
    try {
      const res = await fetch("/api/game/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ atkSplit: split }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "It was not saved. Try again.");
        return;
      }
      setSaved(split);
      setHasSaved(true);
    } catch {
      setError("Connection error. It was not saved. Try again.");
    } finally {
      setIsSaving(false);
    }
  }

  const isSame = split === saved;
  return (
    <Paper form="Form 59" subject="Fighting style">
      <div className="grid grid-cols-2 gap-4">
        <Score label="Attack" value={calculateATK(strength, split, weaponBonus)} note={`${split}% of your strength${weaponBonus > 0 ? `, +${weaponBonus} from gear` : ""}`} />
        <Score label="Defence" value={calculateDEF(strength, split, armorBonus)} note={`${100 - split}% of your strength${armorBonus > 0 ? `, +${armorBonus} from gear` : ""}`} isRight />
      </div>
      <label htmlFor={id} className={cx(sheet.label, "mt-5")}>Where should your strength go?</label>
      <input
        id={id}
        type="range"
        min={GAME_CONSTANTS.ATK_SPLIT_MIN}
        max={GAME_CONSTANTS.ATK_SPLIT_MAX}
        step={step}
        value={split}
        aria-valuetext={`${split}% attack, ${100 - split}% defence`}
        onChange={(event) => { onSplit(Number(event.target.value)); setHasSaved(false); }}
        className={sheet.range}
      />
      <div className={cx(sheet.faint, "flex justify-between text-[14px]")}><span>More defence</span><span>More attack</span></div>
      <div className="mt-4 space-y-3">
        <ActionButton variant="primary" className="w-full sm:w-auto sm:min-w-[18rem]" onClick={save} disabled={isSame && !isSaving} loading={isSaving} loadingLabel="Saving">
          {isSame ? `You use ${saved}% attack now` : `Use ${split}% attack, ${100 - split}% defence`}
        </ActionButton>
        <div role="status">
          {hasSaved ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-[16px] font-semibold">Saved. Your next fight uses it.</p>
              <Link href="/battle/simulator" className={actionButtonClass()}>Try it in the Simulator</Link>
            </div>
          ) : null}
        </div>
        <SheetNote error={error} reason={hasSaved ? null : isSame ? "Move the slider to change it." : `You use ${saved}% attack now.`} />
        {level < NEW_PILOT_LEVEL ? <p className="text-[14px]">New here? Train Strength first. It raises both numbers, while this only moves points between them.</p> : null}
      </div>
    </Paper>
  );
}

function Score({ label, value, note, isRight = false }: { label: string; value: number; note: string; isRight?: boolean }) {
  return (
    <div className={isRight ? "text-right" : undefined}>
      <p className="text-[16px] font-semibold">{label}</p>
      <p className="text-[36px] font-semibold leading-tight tabular-nums">{value}</p>
      <p className={cx(sheet.faint, "text-[14px]")}>{note}</p>
    </div>
  );
}

const TRY_STRENGTH = 50;
const TRY_GEAR = 20;

/** Plays with numbers the pilot does not have yet. Nothing here is saved. */
function WhatIf({ split, strength, weaponBonus, armorBonus }: Omit<Props, "level">) {
  const [trial, setTrial] = useState({ strength: Math.round(strength), weaponBonus, armorBonus });
  const set = (key: keyof typeof trial) => (value: number) => setTrial((before) => ({ ...before, [key]: value }));
  return (
    <Panel>
      <h2 className="text-[18px] font-semibold text-ink">What if you were stronger?</h2>
      <p className="mt-1 text-[14px] text-ink-muted">Try other numbers with the split above. Nothing here is saved.</p>
      <div className="mt-4 grid gap-x-6 gap-y-3 sm:grid-cols-3">
        <Slider label="Strength" value={trial.strength} min={1} max={Math.max(TRY_STRENGTH, Math.round(strength) * 2)} onChange={set("strength")} />
        <Slider label="Attack from gear" value={trial.weaponBonus} min={0} max={Math.max(TRY_GEAR, weaponBonus * 2)} onChange={set("weaponBonus")} />
        <Slider label="Defence from gear" value={trial.armorBonus} min={0} max={Math.max(TRY_GEAR, armorBonus * 2)} onChange={set("armorBonus")} />
      </div>
      <p className="mt-3 text-[18px] font-semibold tabular-nums text-ink">
        Attack {calculateATK(trial.strength, split, trial.weaponBonus)}, defence {calculateDEF(trial.strength, split, trial.armorBonus)}
      </p>
    </Panel>
  );
}

interface SliderProps { label: string; value: number; min: number; max: number; onChange: (value: number) => void }

function Slider({ label, value, min, max, onChange }: SliderProps) {
  const id = useId();
  return (
    <div>
      <div className="flex justify-between text-[14px]"><label htmlFor={id} className="text-ink-muted">{label}</label><span className="font-semibold tabular-nums text-ink">{value}</span></div>
      <input id={id} type="range" min={min} max={max} value={value} onChange={(event) => onChange(Number(event.target.value))} className="h-11 w-full cursor-pointer accent-[rgb(var(--t-accent))]" />
    </div>
  );
}
