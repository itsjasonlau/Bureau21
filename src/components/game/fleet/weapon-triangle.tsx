import { ShipBadge } from "@/components/game/fleet/art";
import { BATTLE, SHIPS, WEAPON_BEATS } from "@/lib/fleet/config";
import { SHIP_KEYS, type ShipKey } from "@/lib/fleet/types";

function preyOf(ship: ShipKey): ShipKey {
  return SHIP_KEYS.find((key) => SHIPS[key].weapon === WEAPON_BEATS[SHIPS[ship].weapon]) ?? ship;
}

/** Which ship is strong against which. */
export function WeaponTriangle() {
  return (
    <div>
      <ul className="space-y-1.5 text-[13px]">
        {SHIP_KEYS.map((ship) => {
          const prey = preyOf(ship);
          return (
            <li key={ship} className="grid grid-cols-[7rem_2.75rem_1fr] items-center">
              <span className="flex items-center gap-2 text-ink">
                <ShipBadge ship={ship} className="h-7 w-7" />
                {SHIPS[ship].name}
              </span>
              <span className="text-[12px] text-ink-muted">beats</span>
              <span className="flex items-center gap-2 text-ink-muted">
                <ShipBadge ship={prey} className="h-7 w-7" />
                {SHIPS[prey].name}
              </span>
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-[12px] leading-relaxed text-ink-muted">
        A ship does {BATTLE.COUNTER} times the damage to the type it beats. A side breaks and loses once about a third
        of its tons are gone.
      </p>
    </div>
  );
}
