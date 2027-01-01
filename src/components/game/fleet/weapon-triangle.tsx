import { ShipMark } from "@/components/game/fleet/ship-mark";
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
            <li key={ship} className="grid grid-cols-[6.5rem_2.75rem_1fr] items-center">
              <span className="flex items-center gap-2 text-ink">
                <ShipMark ship={ship} className="h-5 w-5 shrink-0 text-accent" />
                {SHIPS[ship].name}
              </span>
              <span className="text-[12px] text-ink-muted">beats</span>
              <span className="flex items-center gap-2 text-ink-muted">
                <ShipMark ship={prey} className="h-5 w-5 shrink-0 opacity-60" />
                {SHIPS[prey].name}
              </span>
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-[12px] leading-relaxed text-ink-muted">
        A ship does {BATTLE.COUNTER} times the damage to the type it beats. A side that loses{" "}
        {Math.round(BATTLE.BREAK_AT_LOSS * 100)}% of its tons breaks and loses the battle.
      </p>
    </div>
  );
}
