import "./fleet.css";
import { ShipArt } from "@/components/game/fleet/art";
import { SHIPS, WEAPON_BEATS } from "@/lib/fleet/config";
import { SHIP_KEYS, type ShipKey } from "@/lib/fleet/types";
import { formatTons } from "@/lib/fleet-view/format";

function targetName(ship: ShipKey): string {
  const target = SHIP_KEYS.find((key) => SHIPS[key].weapon === WEAPON_BEATS[SHIPS[ship].weapon]);
  return target ? SHIPS[target].name : "";
}

/** One ship waiting beside the slipway. */
function Berth({ ship, checked, onPick }: { ship: ShipKey; checked: boolean; onPick: () => void }) {
  const spec = SHIPS[ship];
  return (
    <label
      className={`group relative flex cursor-pointer flex-col items-center border-t-2 px-1 pb-3 pt-2 text-center transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:-outline-offset-2 has-[:focus-visible]:outline-accent sm:flex-row sm:gap-3 sm:px-4 sm:text-left ${
        checked ? "border-accent bg-accent/[0.14]" : "border-edge bg-[#04090d]/50 hover:border-ink-faint hover:bg-accent/[0.07] active:bg-accent/[0.14]"
      }`}
    >
      <input type="radio" name="ship" value={ship} checked={checked} onChange={onPick} className="sr-only" />
      <ShipArt ship={ship} sizes="128px" className="h-12 w-20 transition-transform duration-200 group-hover:scale-110 motion-reduce:transition-none sm:h-16 sm:w-24" />
      <span>
        <span className={`block text-sm font-semibold ${checked ? "text-accent" : "text-ink"}`}>{spec.name}</span>
        <span className="block text-[12px] leading-snug text-ink-muted">{formatTons(spec.tons)}</span>
        <span className="block text-[12px] leading-snug text-ink-muted">beats {targetName(ship)}</span>
      </span>
    </label>
  );
}

/** The slipway: the chosen ship fills it, the others wait along the bottom. */
export function ShipStage({ ship, onPick }: { ship: ShipKey; onPick: (ship: ShipKey) => void }) {
  const spec = SHIPS[ship];
  return (
    <div className="fleet-space fleet-bay overflow-hidden rounded-t-panel">
      <div aria-hidden="true" className="fleet-bay-lines" />
      <div className="relative h-[290px] sm:h-[400px]">
        <div aria-hidden="true" key={ship} className="fleet-rolled-out absolute inset-0">
          <ShipArt
            ship={ship}
            sizes="(min-width: 640px) 720px, 100vw"
            eager
            className="fleet-hull absolute bottom-0 right-0 h-[82%] w-full object-right-bottom sm:bottom-2 sm:h-[94%] sm:w-[92%]"
          />
        </div>
        <div className="fleet-label absolute left-4 top-4 sm:left-6 sm:top-6">
          <h2 id="order-title" className="text-[13px] font-semibold text-ink-muted">Order ships</h2>
          <p className="font-display text-[32px] leading-none tracking-[0.02em] text-ink sm:text-5xl">{spec.name}</p>
          <p className="mt-2 text-sm text-ink">{spec.role}</p>
        </div>
      </div>
      <fieldset className="relative">
        <legend className="sr-only">Ship type</legend>
        <div className="grid grid-cols-3 items-stretch">
          {SHIP_KEYS.map((key) => (
            <Berth key={key} ship={key} checked={ship === key} onPick={() => onPick(key)} />
          ))}
        </div>
      </fieldset>
    </div>
  );
}
