"use client";

import { mainShip } from "@/components/game/fleet/chart-fleets";
import { FormError } from "@/components/game/fleet/fleet-dialog";
import { CountdownBlock, useServerNow } from "@/components/game/fleet/server-clock";
import { ShipMark } from "@/components/game/fleet/ship-mark";
import { useFleetAction, type FleetLink } from "@/components/game/fleet/use-fleet";
import { ActionButton } from "@/components/ui/action-button";
import { toast } from "@/components/ui/toaster";
import type { FleetState, FleetStatus, FleetView } from "@/lib/fleet/types";
import { describeShips, formatMoment, formatTons } from "@/lib/fleet-view/format";

function headline(fleet: FleetView, place: string): string {
  if (fleet.status === "returning") return `Coming home from ${place}`;
  if (fleet.status === "sieging") return `Besieging ${place}`;
  return fleet.purpose === "attack" ? `Attacking ${place}` : `Reinforcing ${place}`;
}

const TIMING: Record<FleetStatus, [caption: string, doneCaption: string]> = {
  travelling: ["until arrival", "arriving"],
  sieging: ["until battle", "battle due"],
  returning: ["until home", "landing"],
  garrison: ["", ""],
};

function FleetTiming({ fleet }: { fleet: FleetView }) {
  const nowMs = useServerNow();
  const due = fleet.status === "returning" ? fleet.returnsAt : fleet.status === "sieging" ? fleet.battleAt : fleet.arrivesAt;
  const [caption, doneCaption] = TIMING[fleet.status];
  if (!due) return null;
  return (
    <p className="text-[12px] text-ink-muted sm:text-right">
      <CountdownBlock to={due} caption={caption} doneCaption={doneCaption} className="text-lg text-ink" />
      {fleet.status === "travelling" && fleet.battleAt && fleet.battleAt !== fleet.arrivesAt ? (
        <span className="block">Battle {formatMoment(Date.parse(fleet.battleAt), nowMs)}</span>
      ) : null}
    </p>
  );
}

function FleetRow({ fleet, place, send }: { fleet: FleetView; place: string; send: FleetLink["send"] }) {
  const { busy, error, run } = useFleetAction(send);

  const recall = () => run("recall", { fleetId: fleet.id }, () => toast("Fleet called back", "info"));

  return (
    <li className="py-3 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div className="flex min-w-0 flex-1 basis-56 items-start gap-3">
          <ShipMark ship={mainShip(fleet)} className={`h-8 w-8 shrink-0 ${fleet.status === "returning" ? "text-ink-muted" : "text-accent"}`} />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-ink">{headline(fleet, place)}</p>
            <p className="text-[13px] text-ink-muted">
              {describeShips(fleet.ships)}. {formatTons(fleet.tons)}.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <FleetTiming fleet={fleet} />
          {fleet.canRecall ? (
            <ActionButton size="sm" loading={busy} onClick={() => void recall()} aria-label={`Call back the fleet for ${place}`}>
              Call back
            </ActionButton>
          ) : null}
        </div>
      </div>
      <FormError message={error} />
    </li>
  );
}

/** Everything the player has in flight or on siege. Garrisons live with their land. */
export function FleetsOut({ state, send }: { state: FleetState; send: FleetLink["send"] }) {
  const moving = state.fleets.filter((fleet) => fleet.status !== "garrison");
  const nameOf = (key: string) => state.holdings.find((holding) => holding.key === key)?.name ?? "unknown land";
  return (
    <section aria-labelledby="fleets-title" className="ui-panel p-4 sm:p-5">
      <h2 id="fleets-title" className="mb-3 font-display text-sm uppercase tracking-[0.06em]">
        Fleets out
      </h2>
      {moving.length === 0 ? (
        <p className="text-[13px] text-ink-muted">None of your fleets are on the move.</p>
      ) : (
        <ul className="divide-y divide-edge">
          {moving.map((fleet) => (
            <FleetRow key={fleet.id} fleet={fleet} place={nameOf(fleet.holdingKey)} send={send} />
          ))}
        </ul>
      )}
    </section>
  );
}
