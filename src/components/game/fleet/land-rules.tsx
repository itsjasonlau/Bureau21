import { PlaceArt } from "@/components/game/fleet/art";
import { Disclosure } from "@/components/game/fleet/disclosure";
import { LandConditions } from "@/components/game/fleet/land-conditions";
import { ActionButton } from "@/components/ui/action-button";
import { LAND, PIRATE_ATTACK } from "@/lib/fleet/config";
import type { FleetState, HoldingView } from "@/lib/fleet/types";
import { formatTons } from "@/lib/fleet-view/format";
import { landLimitAdvice } from "@/lib/fleet-view/preview";

const inHours = (ms: number) => ms / (60 * 60 * 1000);

/** The pirate place with the fewest tons on it. */
function weakestPirateLand(holdings: HoldingView[]): HoldingView | null {
  const held = holdings.filter((holding) => holding.pirateTons !== null);
  return held.length === 0 ? null : held.reduce((best, holding) => (holding.pirateTons! < best.pirateTons! ? holding : best));
}

function FirstTarget({ holding, onSelect }: { holding: HoldingView; onSelect: (key: string) => void }) {
  return (
    <div className="fleet-space overflow-hidden rounded-t-panel">
      <PlaceArt kind={holding.kind} sizes="360px" className="aspect-video w-full" />
      <div className="fleet-art-shade absolute inset-0" />
      <div className="fleet-label absolute inset-x-5 bottom-4">
        <p className="text-[13px] text-ink-muted">Weakest pirate land</p>
        <p className="font-display text-lg leading-snug text-ink">{holding.name}</p>
        <p className="text-[13px] tabular-nums text-ink">{formatTons(holding.pirateTons ?? 0)}</p>
      </div>
      <ActionButton variant="primary" size="sm" className="absolute bottom-4 right-4" onClick={() => onSelect(holding.key)} aria-label={`Look at ${holding.name}`}>
        Look
      </ActionButton>
    </div>
  );
}

function HowItWorks() {
  return (
    <Disclosure label="How taking land works">
      <ul className="space-y-3 pb-2 pt-1 text-[13px] leading-relaxed text-ink-muted">
        <li>
          <strong className="block text-ink">Pirate land</strong>
          You fight the moment your fleet arrives. Win and the land is yours.
        </li>
        <li>
          <strong className="block text-ink">Another pilot&apos;s land</strong>
          Your fleet lays siege for at least {inHours(LAND.MIN_SIEGE_MS)} hours. The battle is at the place&apos;s defence hour, so its
          owner has time to answer.
        </li>
        <li>
          <strong className="block text-ink">After a battle</strong>
          Land that changes hands is protected for {inHours(LAND.PROTECTION_MS)} hours, or{" "}
          {inHours(LAND.PROTECTION_UNDEFENDED_MS)} if it was barely defended.
        </li>
        <li>
          <strong className="block text-ink">Keeping it</strong>
          Pirates attack every place you hold about once every {inHours(PIRATE_ATTACK.EVERY_MS) / 24} days, at its defence hour. Empty
          land falls to them without a fight.
        </li>
      </ul>
    </Disclosure>
  );
}

/** Beside the map until a place is picked: what is still needed, or a first place to look at. */
export function LandRules({ state, onSelect }: { state: FleetState; onSelect: (key: string) => void }) {
  const isBlocked = state.landConditions.some((condition) => !condition.met);
  const target = isBlocked || landLimitAdvice(state) ? null : weakestPirateLand(state.holdings);
  return (
    <section aria-labelledby="land-rules-title" className={`ui-panel ${isBlocked ? "" : "hidden xl:block"}`}>
      {target ? <FirstTarget holding={target} onSelect={onSelect} /> : null}
      <div className="px-5 pb-3 pt-5">
        <h2 id="land-rules-title" className="font-display text-sm uppercase tracking-[0.06em]">Pick a place on the map</h2>
        {isBlocked ? (
          <div className="mt-3 text-[13px] leading-relaxed">
            <strong className="text-ink">Before you take land</strong>
            <LandConditions conditions={state.landConditions} />
          </div>
        ) : null}
        <div className="mt-2">
          <HowItWorks />
        </div>
      </div>
    </section>
  );
}
