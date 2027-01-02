"use client";

import { useState } from "react";
import { ConfirmDialog } from "@/components/game/fleet/fleet-dialog";
import { countOf, whole } from "@/components/game/sheet/amount";
import { ActionButton } from "@/components/ui/action-button";
import { topTier } from "@/lib/garden/predict";
import { BASE_OFFLINE_CAP_HOURS, PROPERTIES, STAFF_MAX_SKILL, STAFF_ROLES, STAFF_UNLOCK_TIER, type StaffRole } from "@/lib/hydroponics/config";
import { calcWagePerHour, getHireCost, getMaxStaff, getTechEffect, staffOnShift } from "@/lib/hydroponics/engine";
import { RESTING_ROLES } from "@/lib/hydroponics/not-for-sale";
import type { HydroponicsGameState, StaffMember } from "@/lib/hydroponics/types";
import { FarmRow, SELECT_CLASS } from "./farm-parts";
import { ROLE_JOB, isSkillUseful, placeName, wageDiscountOf, wageIfHired } from "./farm-text";

const HIRE_ROLES = STAFF_ROLES.filter((r) => !RESTING_ROLES.has(r.role));
const LEVELS = Array.from({ length: STAFF_MAX_SKILL }, (_, i) => i + 1);

interface Props {
  state: HydroponicsGameState;
  credits: number;
  isBusy: (key: string) => boolean;
  onHire: (role: StaffRole, skillLevel: number) => void;
  onFire: (staffId: string) => void;
  onAssign: (staffId: string, propertyId: string | null) => void;
}

export function StaffPanel({ state, credits, isBusy, onHire, onFire, onAssign }: Props) {
  const [leaving, setLeaving] = useState<StaffMember | null>(null);
  const most = getMaxStaff(state.properties);
  const isOpen = topTier(state) >= STAFF_UNLOCK_TIER;
  const discount = wageDiscountOf(state);
  const working = new Set(staffOnShift(state.staff, credits, discount).map((s) => s.id));
  const wages = state.staff.reduce((sum, s) => sum + calcWagePerHour(s, discount), 0);
  const cap = BASE_OFFLINE_CAP_HOURS + getTechEffect(state.techUnlocked, "offlineCapBonus");

  return (
    <>
      <h2 className="text-[18px] font-semibold text-ink">{isOpen ? `Your staff: ${state.staff.length} of ${most}` : "Staff"}</h2>
      <p className="mt-1 max-w-[65ch] text-[14px] text-ink-muted">
        {isOpen
          ? `You only pay wages for the time you are away, up to ${cap} hours. If you run out of credits they rest, and you never owe them.`
          : `Buy the ${PROPERTIES.find((p) => p.tier === STAFF_UNLOCK_TIER)?.name} to hire people who work while you are away.`}
      </p>
      {wages > 0 ? <p className="mt-2 text-[16px] font-semibold text-ink">Wages: {countOf(wages, "credit")} an hour</p> : null}

      {state.staff.length > 0 ? (
        <ul className="mt-2 divide-y divide-edge">
          {state.staff.map((member) => (
            <Member key={member.id} member={member} state={state} wage={calcWagePerHour(member, discount)} isWorking={working.has(member.id)} isBusy={isBusy(`staff:${member.id}`)} onAssign={onAssign} onLetGo={() => setLeaving(member)} />
          ))}
        </ul>
      ) : null}
      {isOpen ? <Hiring credits={credits} discount={discount} isFull={state.staff.length >= most} isBusy={isBusy} onHire={onHire} /> : null}

      {leaving ? (
        <ConfirmDialog title={`Let ${leaving.name} go?`} confirmLabel="Let them go" busy={false} error={null} focusAfter="farm-tab-staff" onClose={() => setLeaving(null)} onConfirm={() => { onFire(leaving.id); setLeaving(null); }}>
          <p>They leave for good. You do not get back what you paid to hire them.</p>
        </ConfirmDialog>
      ) : null}
    </>
  );
}

interface MemberProps {
  member: StaffMember;
  state: HydroponicsGameState;
  wage: number;
  isWorking: boolean;
  isBusy: boolean;
  onAssign: Props["onAssign"];
  onLetGo: () => void;
}

function Member({ member, state, wage, isWorking, isBusy, onAssign, onLetGo }: MemberProps) {
  const { id, name, role, skillLevel, assignedPropertyId } = member;
  const label = STAFF_ROLES.find((r) => r.role === role)?.label;
  return (
    <FarmRow title={name} detail={`${label}, skill ${skillLevel}, ${countOf(wage, "credit")} an hour`} action={
      <div className="flex gap-2 sm:w-[22rem]">
        <select value={assignedPropertyId ?? ""} onChange={(event) => onAssign(id, event.target.value || null)} disabled={isBusy} aria-label={`Where ${name} works`} className={SELECT_CLASS}>
          <option value="">No place yet</option>
          {state.properties.map((p) => <option key={p.id} value={p.id}>{placeName(p.id)}</option>)}
        </select>
        <ActionButton variant="danger" className="shrink-0 whitespace-nowrap" onClick={onLetGo} loading={isBusy} aria-label={`Let ${name} go`}>Let go</ActionButton>
      </div>
    }>
      <p>{ROLE_JOB[role]}</p>
      {!isWorking ? <p className="font-semibold text-warning">Resting until you have enough credits for the wages.</p> : null}
      {isWorking && !assignedPropertyId && !RESTING_ROLES.has(role) ? <p className="font-semibold text-warning">Paid, but does no work until you choose a place.</p> : null}
    </FarmRow>
  );
}

interface HiringProps { credits: number; discount: number; isFull: boolean; isBusy: Props["isBusy"]; onHire: Props["onHire"] }

function Hiring({ credits, discount, isFull, isBusy, onHire }: HiringProps) {
  const [skill, setSkill] = useState(1);
  const cost = getHireCost(skill);
  const canPay = credits >= cost;
  return (
    <div className="mt-5 border-t border-edge pt-4">
      <h3 className="text-[18px] font-semibold text-ink">Hire someone</h3>
      <div className="mt-3 sm:w-72">
        <label htmlFor="staff-skill" className="text-[16px] text-ink">Skill level</label>
        <select id="staff-skill" value={skill} onChange={(event) => setSkill(Number(event.target.value))} className={`${SELECT_CLASS} mt-1`}>
          {LEVELS.map((level) => <option key={level} value={level}>{level}</option>)}
        </select>
      </div>
      <p className="mt-2 text-[14px] text-ink-muted">Only a Botanist works better with more skill. For the others it just costs more.</p>
      <ul className="mt-1 divide-y divide-edge">
        {HIRE_ROLES.map(({ role, label }) => (
          <FarmRow key={role} title={label} detail={`${countOf(wageIfHired(role, skill, discount), "credit")} an hour`} action={
            <ActionButton block onClick={() => onHire(role, skill)} disabled={isFull || !canPay} loading={isBusy(`hire:${role}`)} loadingLabel="Hiring" aria-label={`${label}: ${isFull ? "no room for more staff" : canPay ? `hire for ${cost} credits` : `needs ${cost} credits`}`}>
              {isFull ? "No room" : canPay ? `Hire for ${whole(cost)}` : `Needs ${whole(cost)} credits`}
            </ActionButton>
          }>{ROLE_JOB[role]}{skill > 1 && !isSkillUseful(role) ? " Skill 1 does the same job." : ""}</FarmRow>
        ))}
      </ul>
      {isFull ? <p className="mt-3 text-[14px] text-ink-muted">Buy another place to make room for more.</p> : null}
    </div>
  );
}
