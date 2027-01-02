"use client";

import { useState, type ReactNode } from "react";
import { ActionButton } from "@/components/ui/action-button";
import { Panel } from "@/components/ui/panel";
import { GAME_CONSTANTS } from "@/lib/constants";
import { isSameSettings, playedSettings, splitStep, splitStrength, waitChoices, type CombatSettings } from "./battle-settings/choices";

interface Props {
  initial: CombatSettings & { herbs: number };
  strength: number;
}

const SELECT_CLASS =
  "min-h-[44px] w-full rounded-control border border-edge-strong bg-surface-sunken px-3 text-[16px] text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent disabled:border-dashed disabled:text-ink-muted sm:w-56";

const SWITCH_CLASS =
  "relative h-7 w-12 cursor-pointer appearance-none rounded-full border border-edge-strong bg-surface-sunken transition-colors before:absolute before:left-1 before:top-1 before:h-[18px] before:w-[18px] before:rounded-full before:bg-ink-muted before:transition-transform checked:border-accent checked:bg-accent checked:before:translate-x-5 checked:before:bg-[rgb(var(--t-accent-ink))] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent motion-reduce:transition-none motion-reduce:before:transition-none";

export function BattleSettingsClient({ initial: { herbs, ...initial }, strength }: Props) {
  const [saved, setSaved] = useState<CombatSettings>(() => playedSettings(initial));
  const [settings, setSettings] = useState(saved);
  const [isSaving, setIsSaving] = useState(false);
  const [hasSaved, setHasSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isChanged = !isSameSettings(settings, saved);

  function change(next: Partial<CombatSettings>) {
    setSettings((current) => ({ ...current, ...next }));
    setHasSaved(false);
    setError(null);
  }

  async function save() {
    const sent = settings;
    setIsSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/game/battle/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(sent),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Your settings were not saved. Try again.");
        return;
      }
      setSaved(sent);
      setHasSaved(true);
    } catch {
      setError("Connection error. Your settings were not saved.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      <SplitPanel strength={strength} savedSplit={saved.atkSplit} split={settings.atkSplit} onChange={(atkSplit) => change({ atkSplit })} />

      <Panel>
        <h2 className="text-[20px] font-semibold text-ink">After a fight</h2>
        <div className="mt-2 divide-y divide-edge">
          <Switch
            label="Heal with a herb after a fight you start"
            hint={`If you are hurt, one herb fills your Life Force. It does nothing when someone attacks you. ${herbs > 0 ? `You have ${herbs}.` : "You have no herbs."}`}
            isOn={settings.autoHerbs}
            onChange={(autoHerbs) => change({ autoHerbs })}
          />
          <Switch
            label="Hide the details from pilots you attack"
            hint="They see who won, but not each hit. You still see everything."
            isOn={settings.hideBattleLogs}
            onChange={(hideBattleLogs) => change({ hideBattleLogs })}
          />
          <Row label="Rest after being attacked" hint="Nobody can attack you again until this time is up.">
            <select aria-label="Rest after being attacked" value={settings.battleCooldown} onChange={(e) => change({ battleCooldown: Number.parseInt(e.target.value, 10) })} className={SELECT_CLASS}>
              {waitChoices(saved.battleCooldown).map((minutes) => <option key={minutes} value={minutes}>{minutes} minutes</option>)}
            </select>
          </Row>
        </div>
      </Panel>

      <Panel className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-[16px]">
          {error ? <p role="alert" className="text-danger">{error}</p> : null}
          <p role="status" className={hasSaved ? "font-semibold text-success" : "text-ink-muted"}>
            {hasSaved ? "Saved. Your next fight uses these settings." : error ? "" : isChanged ? "You have changes that are not saved." : "Nothing to save. You have not changed anything."}
          </p>
        </div>
        <ActionButton variant="primary" disabled={!isChanged} loading={isSaving} loadingLabel="Saving" onClick={() => void save()} className="w-full sm:w-44">
          {hasSaved ? "Saved" : "Save settings"}
        </ActionButton>
      </Panel>
    </div>
  );
}

interface SplitProps { strength: number; savedSplit: number; split: number; onChange: (split: number) => void }

function SplitPanel({ strength, savedSplit, split, onChange }: SplitProps) {
  const { attack, defence } = splitStrength(strength, split);
  return (
    <Panel>
      <h2 className="text-[20px] font-semibold text-ink">Attack or defence?</h2>
      <p className="mt-1 max-w-[62ch] text-[14px] leading-relaxed text-ink-muted">
        Your strength is shared between the two. More attack means you hit harder. More defence means each hit hurts you less.
        It counts when you attack and when you are attacked.
      </p>
      <div className="mt-4 grid grid-cols-2 gap-4">
        <Side name="Attack" share={split} points={attack} />
        <Side name="Defence" share={100 - split} points={defence} isRight />
      </div>
      <input
        type="range"
        aria-label="Share of strength put into attack"
        aria-valuetext={`${split}% attack, ${100 - split}% defence`}
        min={GAME_CONSTANTS.ATK_SPLIT_MIN}
        max={GAME_CONSTANTS.ATK_SPLIT_MAX}
        step={splitStep(savedSplit)}
        value={split}
        onChange={(e) => onChange(Number.parseInt(e.target.value, 10))}
        className="mt-1 block h-11 w-full cursor-pointer accent-[rgb(var(--t-accent))] focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
      />
      <p className="text-[14px] text-ink-muted">Your weapon and armour add to these. The most you can put on one side is {GAME_CONSTANTS.ATK_SPLIT_MAX}%.</p>
    </Panel>
  );
}

function Side({ name, share, points, isRight = false }: { name: string; share: number; points: number; isRight?: boolean }) {
  return (
    <p className={isRight ? "text-right" : undefined}>
      <span className="block text-[14px] font-semibold text-ink">{name}</span>
      <span className="block text-[24px] font-semibold tabular-nums text-ink">{share}%</span>
      <span className="block text-[14px] tabular-nums text-ink-muted">{points} strength</span>
    </p>
  );
}

function Row({ label, hint, children }: { label: string; hint: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="text-[16px] font-semibold text-ink">{label}</p>
        <p className="mt-0.5 max-w-[56ch] text-[14px] text-ink-muted">{hint}</p>
      </div>
      {children}
    </div>
  );
}

function Switch({ label, hint, isOn, onChange }: { label: string; hint: string; isOn: boolean; onChange: (isOn: boolean) => void }) {
  return (
    <label className="flex min-h-[44px] cursor-pointer items-start justify-between gap-4 py-4">
      <span>
        <span className="block text-[16px] font-semibold text-ink">{label}</span>
        <span className="mt-0.5 block max-w-[56ch] text-[14px] text-ink-muted">{hint}</span>
      </span>
      <span className="flex flex-none items-center gap-2 text-[14px] text-ink-muted">
        <span aria-hidden="true">{isOn ? "On" : "Off"}</span>
        <input type="checkbox" checked={isOn} onChange={(e) => onChange(e.target.checked)} className={SWITCH_CLASS} />
      </span>
    </label>
  );
}
