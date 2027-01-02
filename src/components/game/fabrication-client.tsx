"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ItemPicture } from "@/components/game/gear/item-picture";
import { waitText, whole } from "@/components/game/sheet/amount";
import { ChoiceList, ResultSheet, SheetNote } from "@/components/game/sheet/sheet-parts";
import { useCountdown } from "@/components/game/sheet/use-countdown";
import { ActionButton, actionButtonClass } from "@/components/ui/action-button";
import { Panel } from "@/components/ui/panel";
import { Paper } from "@/components/ui/paper";
import { Skeleton } from "@/components/ui/skeleton";
import { itemBonusText } from "@/lib/item-bonus";

interface RecipeItem { name: string; type: string; bonusType: string; bonusAmt: number }
interface Recipe { tier: number; oreCost: number; items: RecipeItem[] }

interface FabState {
  ore: number;
  cooldownRemaining: number;
  cooldownMinutes: number;
  recipes: Recipe[];
}

interface Made { name: string; type: string; tier: number; bonusType: string; bonusAmt: number; oreCost: number }

const TIER_NAMES: Record<number, string> = { 1: "Common", 2: "Rare", 3: "Legendary" };
const LOAD_FAILED = "The Fabrication Deck did not load. Reload the page to try again.";
const LOST_CONNECTION = "Connection error. Reload the page to check your ore before you try again.";

async function readDeck(): Promise<FabState> {
  const res = await fetch("/api/game/fabrication");
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? LOAD_FAILED);
  return data;
}

const ask = (body: Record<string, string>) =>
  fetch("/api/game/fabrication", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

export function FabricationClient() {
  const [state, setState] = useState<FabState | null>(null);
  /** "mine", or the name of the item being made. */
  const [busy, setBusy] = useState<string | null>(null);
  const [tier, setTier] = useState(1);
  const [found, setFound] = useState<number | null>(null);
  const [made, setMade] = useState<Made | null>(null);
  const [drillError, setDrillError] = useState<string | null>(null);
  const [craftError, setCraftError] = useState<string | null>(null);
  const { left, start } = useCountdown();

  const load = useCallback(async () => {
    try {
      const data = await readDeck();
      setState(data);
      start(data.cooldownRemaining * 60);
    } catch (err) {
      setDrillError(err instanceof Error ? err.message : LOAD_FAILED);
    }
  }, [start]);

  useEffect(() => { void load(); }, [load]);

  async function mine() {
    if (busy) return;
    setBusy("mine");
    setDrillError(null);
    setFound(null);
    try {
      const res = await ask({ action: "mine" });
      const data = await res.json();
      if (!res.ok) {
        setDrillError(data.error ?? "The drill did not start. Try again.");
        return;
      }
      setFound(data.oreGain);
      await load();
    } catch {
      setDrillError(LOST_CONNECTION);
    } finally {
      setBusy(null);
    }
  }

  async function craft(itemName: string) {
    if (busy) return;
    setBusy(itemName);
    setCraftError(null);
    try {
      const res = await ask({ action: "craft", itemName });
      const data = await res.json();
      if (!res.ok) {
        setCraftError(data.error ?? "It was not made. Try again.");
        return;
      }
      setMade({ ...data.item, oreCost: data.oreCost });
      await load();
    } catch {
      setCraftError(LOST_CONNECTION);
    } finally {
      setBusy(null);
    }
  }

  if (!state) {
    return drillError
      ? <Panel><p role="alert" className="text-[16px] text-danger">{drillError}</p></Panel>
      : <Panel><p role="status" className="sr-only">Loading the Fabrication Deck</p><Skeleton className="h-80 w-full" /></Panel>;
  }

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
      <Panel>
        <h2 className="text-[18px] font-semibold text-ink">Ore drill</h2>
        <p className="mt-3 text-[14px] text-ink-muted">You have</p>
        <p className="text-[28px] font-semibold leading-tight tabular-nums text-ink">{whole(state.ore)} ore</p>
        <p role="status" className="min-h-[1.5rem] text-[16px] font-semibold text-success">{found === null ? "" : `+${found} ore from that run`}</p>
        <ActionButton variant="primary" block className="mt-3" onClick={mine} disabled={left > 0 || (busy !== null && busy !== "mine")} loading={busy === "mine"} loadingLabel="Drilling">
          {left > 0 ? `Ready in ${waitText(left)}` : "Run the drill"}
        </ActionButton>
        <p className="mt-3 text-[14px] text-ink-muted">Each run finds 3 to 8 ore. Then the drill cools down for {state.cooldownMinutes} minutes.</p>
        {drillError ? <p role="alert" className="mt-2 text-[14px] text-danger">{drillError}</p> : null}
      </Panel>

      {made ? (
        <ResultSheet
          form="Form 58"
          subject="Craft request"
          title={made.name}
          stamp="Made"
          note={itemBonusText(made.bonusType, made.bonusAmt)}
          rows={[{ label: "Ore used", value: whole(made.oreCost) }, { label: "Ore left", value: whole(state.ore) }]}
        >
          <Link href="/inventory" className={actionButtonClass({ variant: "primary" })}>Put it on in the Gear Room</Link>
          <ActionButton onClick={() => setMade(null)}>Make something else</ActionButton>
        </ResultSheet>
      ) : (
        <CraftSheet recipes={state.recipes} ore={state.ore} tier={tier} onTier={setTier} busy={busy} error={craftError} onCraft={craft} />
      )}
    </div>
  );
}

interface CraftSheetProps {
  recipes: readonly Recipe[];
  ore: number;
  tier: number;
  onTier: (tier: number) => void;
  busy: string | null;
  error: string | null;
  onCraft: (itemName: string) => void;
}

function CraftSheet({ recipes, ore, tier, onTier, busy, error, onCraft }: CraftSheetProps) {
  const recipe = recipes.find((option) => option.tier === tier) ?? recipes[0];
  const missing = recipe.oreCost - ore;
  return (
    <Paper form="Form 58" subject="Craft request">
      <ChoiceList
        legend="How good should it be?"
        name="tier"
        value={recipe.tier}
        onChange={onTier}
        className="grid-cols-1 sm:grid-cols-3"
        options={recipes.map((option) => ({ value: option.tier, label: TIER_NAMES[option.tier] ?? `Tier ${option.tier}`, detail: `${option.oreCost} ore` }))}
      />
      <div className="mt-4"><SheetNote error={error} reason={missing > 0 ? `You need ${whole(missing)} more ore for one of these. Run the drill to get some.` : "You always get the one you pick."} /></div>
      <ul className="mt-1 divide-y divide-[rgb(var(--t-paper-edge))]">
        {recipe.items.map((item) => (
          <li key={item.name} className="grid grid-cols-[56px_minmax(0,1fr)] items-center gap-x-3 gap-y-3 py-3 last:pb-0 sm:grid-cols-[56px_minmax(0,1fr)_auto]">
            <ItemPicture name={item.name} type={item.type} tier={recipe.tier} size={56} />
            <div className="min-w-0">
              <h3 className="text-[16px] font-semibold leading-tight">{item.name}</h3>
              <p className="mt-0.5 text-[14px] text-[rgb(var(--t-paper-faint))]">{itemBonusText(item.bonusType, item.bonusAmt)}</p>
            </div>
            <ActionButton
              variant="primary"
              className="col-span-2 sm:col-span-1 sm:w-40"
              onClick={() => onCraft(item.name)}
              disabled={missing > 0 || (busy !== null && busy !== item.name)}
              loading={busy === item.name}
              loadingLabel="Making"
              aria-label={missing > 0 ? `${item.name}: needs ${recipe.oreCost} ore, you have ${ore}` : `Make ${item.name} for ${recipe.oreCost} ore`}
            >
              {missing > 0 ? `Needs ${recipe.oreCost} ore` : "Make it"}
            </ActionButton>
          </li>
        ))}
      </ul>
    </Paper>
  );
}
