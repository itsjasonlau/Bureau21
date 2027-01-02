"use client";

import { whole } from "@/components/game/sheet/amount";
import { ActionButton } from "@/components/ui/action-button";
import { EQUIPMENT, PROPERTIES } from "@/lib/hydroponics/config";
import { getEquipmentCost } from "@/lib/hydroponics/engine";
import { RESTING_EQUIPMENT } from "@/lib/hydroponics/not-for-sale";
import type { OwnedProperty } from "@/lib/hydroponics/types";
import { FarmRow } from "./farm-parts";
import { EQUIPMENT_GAIN, placeName } from "./farm-text";

interface Props {
  property: OwnedProperty;
  credits: number;
  isBusy: (key: string) => boolean;
  onUpgrade: (propertyId: string, equipmentId: string) => void;
}

export function EquipmentPanel({ property, credits, isBusy, onUpgrade }: Props) {
  const tier = PROPERTIES.find((p) => p.id === property.id)?.tier ?? 1;
  const levelOf = (id: string) => property.equipment[id] ?? 0;
  const shown = EQUIPMENT.filter((item) => !RESTING_EQUIPMENT.has(item.id) || levelOf(item.id) > 0);

  return (
    <>
      <h2 className="text-[18px] font-semibold text-ink">Equipment in {placeName(property.id)}</h2>
      <p className="mt-1 text-[14px] text-ink-muted">It helps every plot here, from the next seed you plant.</p>
      <ul className="mt-2 divide-y divide-edge">
        {shown.map(({ id, name, maxLevel }) => {
          const level = levelOf(id);
          const isResting = RESTING_EQUIPMENT.has(id);
          const cost = getEquipmentCost(id, level, tier);
          const canPay = credits >= cost;
          const verb = level === 0 ? "Buy" : "Upgrade";
          return (
            <FarmRow
              key={id}
              title={name}
              detail={level === 0 ? "Not bought yet" : `Level ${level} of ${maxLevel}`}
              action={isResting ? null : level >= maxLevel ? <p className="text-[16px] font-semibold text-success">Highest level</p> : (
                <ActionButton block onClick={() => onUpgrade(property.id, id)} disabled={!canPay} loading={isBusy(`equipment:${property.id}:${id}`)} aria-label={canPay ? `${verb} ${name}${level === 0 ? "" : ` to level ${level + 1}`} for ${whole(cost)} credits` : `${name} needs ${whole(cost)} credits`}>
                  {canPay ? `${verb} for ${whole(cost)}` : `Needs ${whole(cost)} credits`}
                </ActionButton>
              )}
            >
              {isResting ? "Yours to keep. It does nothing right now and is not for sale." : EQUIPMENT_GAIN[id]}
            </FarmRow>
          );
        })}
      </ul>
    </>
  );
}
