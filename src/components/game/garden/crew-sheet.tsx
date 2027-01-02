"use client";

import { useState } from "react";
import { PROPERTIES, STAFF_MAX_SKILL, STAFF_ROLES, STAFF_UNLOCK_TIER, type StaffRole } from "@/lib/hydroponics/config";
import { calcWagePerHour, getHireCost, getMaxStaff, getTechEffect } from "@/lib/hydroponics/engine";
import type { HydroponicsAction } from "@/lib/hydroponics/server-actions";
import { ROLE_TEXT } from "@/lib/garden/effects";
import { RESTING_ROLES } from "@/lib/hydroponics/not-for-sale";
import { topTier, type GardenView } from "@/lib/garden/predict";
import { Act, Sheet, money } from "./sheet";

interface CrewSheetProps { view: GardenView; act: (action: HydroponicsAction) => void; onClose: () => void }

const HIRE_ROLES = STAFF_ROLES.filter((r) => !RESTING_ROLES.has(r.role));
const nameOf = (id: string) => PROPERTIES.find((p) => p.id === id)?.name ?? "";

export function CrewSheet({ view, act, onClose }: CrewSheetProps) {
  const { state, credits } = view;
  const [skill, setSkill] = useState(1);
  const [leaving, setLeaving] = useState<string | null>(null);
  const isOpen = topTier(state) >= STAFF_UNLOCK_TIER;
  const room = getMaxStaff(state.properties) - state.staff.length;
  const discount = getTechEffect(state.techUnlocked, "wageDiscount");
  const unlock = PROPERTIES.find((p) => p.tier === STAFF_UNLOCK_TIER)?.name;
  const wage = (role: StaffRole) => Math.round((STAFF_ROLES.find((r) => r.role === role)?.baseWagePerHour ?? 0) * skill * (1 - discount));

  return (
    <Sheet title="Helper robots" note={isOpen ? `${state.staff.length} hired, room for ${room} more` : undefined} onClose={onClose}>
      {!isOpen && <p className="rounded-2xl bg-[#f4e9cf] p-4 text-sm">The charging pads are empty. Robots can join once you own the {unlock}.</p>}
      <ul className="space-y-2">
        {state.staff.map((s) => (
          <li key={s.id} className="rounded-2xl bg-[#f4e9cf] p-3">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="font-bold">{s.name}</h3>
              <span className="text-xs text-[#4b665b]">{money(calcWagePerHour(s, discount))} credits an hour</span>
            </div>
            <p className="text-sm text-[#4b665b]">{ROLE_TEXT[s.role].name}, skill {s.skillLevel}. {ROLE_TEXT[s.role].job}</p>
            <div className="mt-2 flex items-center gap-2">
              <label className="min-w-0 flex-1 text-xs">
                <span className="sr-only">Where {s.name} works</span>
                <select value={s.assignedPropertyId ?? ""} onChange={(e) => act({ action: "assignStaff", staffId: s.id, propertyId: e.target.value || null })} className="h-11 w-full rounded-xl border border-[#d5c7a4] bg-white px-2 text-sm text-[#1f3b33]">
                  <option value="">Charging, no dome</option>
                  {state.properties.map((p) => <option key={p.id} value={p.id}>{nameOf(p.id)}</option>)}
                </select>
              </label>
              {leaving === s.id
                ? <Act onClick={() => act({ action: "fireStaff", staffId: s.id })}>Yes, let go</Act>
                : <Act quiet onClick={() => setLeaving(s.id)} label={`Let ${s.name} go`}>Let go</Act>}
            </div>
          </li>
        ))}
      </ul>
      {isOpen && (
        <div className="mt-4">
          <h3 className="font-bold">Hire another</h3>
          <label className="mt-2 block text-sm">
            Skill level {skill}
            <input type="range" min={1} max={STAFF_MAX_SKILL} value={skill} onChange={(e) => setSkill(Number(e.target.value))} className="h-11 w-full accent-[#1e6b52]" />
          </label>
          <ul className="mt-1 space-y-2">
            {HIRE_ROLES.map(({ role }) => (
              <li key={role} className="flex items-center gap-3 rounded-2xl bg-[#f4e9cf] p-3">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{ROLE_TEXT[role].name}</p>
                  <p className="text-xs text-[#4b665b]">{ROLE_TEXT[role].job} {money(wage(role))} credits an hour.</p>
                </div>
                <Act disabled={room <= 0 || credits < getHireCost(skill)} onClick={() => act({ action: "hireStaff", role, skillLevel: skill })}>{money(getHireCost(skill))} credits</Act>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-[#4b665b]">Wages are worked out when you come back, for up to a day away. If you cannot pay, the dearest robot rests until you can. Nobody leaves and you never owe them.</p>
        </div>
      )}
    </Sheet>
  );
}
