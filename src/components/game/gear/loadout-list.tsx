import { itemBonusText } from "@/lib/item-bonus";
import { itemRank } from "@/lib/wardrobe/picture";
import { GEAR_SLOTS, loadout, SLOT_NAMES, type GearItem } from "@/lib/wardrobe/try-on";
import { ItemPicture } from "./item-picture";

/** What a pilot has on, piece by piece. */
export function LoadoutList({ items }: { items: readonly Omit<GearItem, "id">[] }) {
  const worn = loadout(items);
  return (
    <ul className="grid gap-x-5 gap-y-3 sm:grid-cols-2">
      {GEAR_SLOTS.map((slot) => {
        const item = worn[slot];
        return (
          <li key={slot} className="flex min-w-0 items-center gap-3">
            {item ? (
              <>
                <ItemPicture name={item.name} type={item.type} tier={item.tier} size={52} />
                <span className="min-w-0">
                  <span className="block text-[14px] font-semibold leading-tight text-ink">{item.name}</span>
                  <span className="mt-0.5 block text-[12px] leading-snug text-ink-muted">
                    {itemRank(item.name, item.type, item.tier)}. {itemBonusText(item.bonusType, item.bonusAmt)}
                  </span>
                </span>
              </>
            ) : (
              <>
                <span aria-hidden="true" className="h-[52px] w-[52px] flex-none rounded-chip border border-dashed border-edge-strong" />
                <span className="text-[14px] text-ink-muted">No {SLOT_NAMES[slot].toLowerCase()}</span>
              </>
            )}
          </li>
        );
      })}
    </ul>
  );
}
