"use client";

import Link from "next/link";
import { CROPS, EQUIPMENT, PROPERTIES } from "@/lib/hydroponics/config";
import { getEquipmentCost } from "@/lib/hydroponics/engine";
import type { HydroponicsAction } from "@/lib/hydroponics/server-actions";
import { EQUIPMENT_TEXT } from "@/lib/garden/effects";
import { RESTING_EQUIPMENT } from "@/lib/hydroponics/not-for-sale";
import type { GardenView } from "@/lib/garden/predict";
import { CropPicture } from "./crop-picture";
import { Act, Pips, Sheet, money } from "./sheet";

interface DomeProps {
  view: GardenView;
  propertyId: string;
  act: (action: HydroponicsAction) => void;
  onClose: () => void;
}

const LIGHT: Readonly<Record<string, string>> = {
  indoor: "Lamp beds: 15% faster, and seeds cost a little more.",
  outdoor: "Sunlit beds: 25% bigger harvests, 20% slower, and the seasons count.",
  mixed: "Half lamp beds, half sunlit beds.",
};

export function NextDomeSheet({ view, propertyId, pictures, act, onClose }: DomeProps & { pictures: Readonly<Record<string, string>> }) {
  const def = PROPERTIES.find((p) => p.id === propertyId);
  if (!def) return null;
  const seeds = CROPS.filter((c) => c.unlockTier === def.tier);
  const short = def.cost - view.credits;
  return (
    <Sheet title={def.name} note={def.flavor} onClose={onClose}>
      <ul className="space-y-1.5 text-sm">
        <li><strong>{def.plotCount} new beds.</strong> {LIGHT[def.type]}</li>
        {def.growthBonus > 0 && <li>Everything here grows {Math.round(def.growthBonus * 100)}% faster and gives about as much more.</li>}
        {def.qualityBonus > 0 && <li>Better odds of high quality.</li>}
      </ul>
      {seeds.map((c) => (
        <p key={c.name} className="mt-3 flex items-center gap-2 rounded-2xl bg-[#f4e9cf] p-2 text-sm">
          <CropPicture cropId={c.id} pictures={pictures} size={56} />
          <span><strong>{c.name}</strong> seeds come with it.</span>
        </p>
      ))}
      <div className="mt-4 flex items-center gap-3">
        <Act disabled={short > 0} onClick={() => { act({ action: "buyProperty", propertyId }); onClose(); }}>Open for {money(def.cost)} credits</Act>
        {short > 0 && <p className="text-sm text-[#4b665b]">{money(short)} more to go.</p>}
      </div>
    </Sheet>
  );
}

export function ToolsSheet({ view, propertyId, act, onClose }: DomeProps) {
  const def = PROPERTIES.find((p) => p.id === propertyId);
  const owned = view.state.properties.find((p) => p.id === propertyId);
  if (!def || !owned) return null;
  const shown = EQUIPMENT.filter((e) => !RESTING_EQUIPMENT.has(e.id) || (owned.equipment[e.id] ?? 0) > 0);
  return (
    <Sheet title={def.name} note={LIGHT[def.type]} onClose={onClose}>
      <ul className="space-y-2">
        {shown.map((e) => {
          const level = owned.equipment[e.id] ?? 0;
          const cost = getEquipmentCost(e.id, level, def.tier);
          const text = EQUIPMENT_TEXT[e.id];
          const isResting = RESTING_EQUIPMENT.has(e.id);
          return (
            <li key={e.id} className="flex items-center gap-3 rounded-2xl bg-[#f4e9cf] p-3">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{text.name} <span className="ml-1 align-middle"><Pips value={level} of={e.maxLevel} label={`Level ${level} of ${e.maxLevel}`} /></span></p>
                <p className="text-xs text-[#4b665b]">{text.gain}</p>
              </div>
              {!isResting && (level >= e.maxLevel
                ? <span className="text-sm font-bold text-[#1e6b52]">Full</span>
                : <Act disabled={view.credits < cost} label={`${level ? "Improve" : "Fit"} ${text.name} for ${money(cost)} credits`} onClick={() => act({ action: "upgradeEquipment", propertyId, equipmentId: e.id })}>{money(cost)} credits</Act>)}
            </li>
          );
        })}
      </ul>
      <p className="mt-3 text-xs text-[#4b665b]">Changes count from the next seed you plant. Anything already growing keeps its time.</p>
    </Sheet>
  );
}

export function YardSheet({ onClose }: { onClose: () => void }) {
  const link = "flex min-h-14 items-center justify-between rounded-2xl bg-[#f4e9cf] px-4 font-bold transition-colors hover:bg-[#ecdfbd] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e6b52]";
  return (
    <Sheet title="The yard outside" note="Your garden keeps growing while you are out." onClose={onClose}>
      <div className="space-y-2">
        <Link href="/station/shipyard" className={link}>Build ships in the Shipyard <span aria-hidden="true">→</span></Link>
        <Link href="/war" className={link}>Open Fleet Command <span aria-hidden="true">→</span></Link>
      </div>
    </Sheet>
  );
}
