"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ErrandSheet } from "@/components/game/errand/errand-sheet";
import { FindList } from "@/components/game/errand/find-list";
import { chanceText } from "@/components/game/errand/odds";
import { count, plus, postErrand } from "@/components/game/errand/post";
import { resultId, type Line, type ReceiptData } from "@/components/game/errand/receipt";
import { fuelAt, msUntilFuel, waitText, type FuelSeed, type MotivationSeed } from "@/components/game/errand/regen";
import { useMotivation } from "@/components/game/errand/use-motivation";
import { actionButtonClass } from "@/components/ui/action-button";
import { EXPLORATION_BALANCE } from "@/lib/balance";
import { FUEL_CAP } from "@/lib/vitals";

type FindKey = (typeof EXPLORATION_BALANCE.EVENTS)[number]["key"];

interface Expedition {
  eventType: string;
  creditsGained: number;
  xpGained: number;
  oreGained: number;
  herbsGained: number;
  motivationLeft: number;
  fuelLeft: number;
}

interface Props { motivation: MotivationSeed; fuel: FuelSeed; serverNow: number }

const { MOTIVATION_COST, FUEL_COST, EVENTS } = EXPLORATION_BALANCE;

const PLACES: Record<FindKey, string> = {
  legendary: "Abandoned station",
  rare: "Drifting freighter",
  uncommon: "Asteroid field",
  common_route: "New route",
  common_flora: "Space plants",
  empty: "Quiet sector",
  miss: "False signal",
};

/** The reply names both common finds "common"; only one of them brings herbs. */
function findKey({ eventType, herbsGained }: Expedition): FindKey {
  if (eventType === "common") return herbsGained > 0 ? "common_flora" : "common_route";
  return eventType as FindKey;
}

function payText({ credits, xp, ore, herbs }: { credits: number; xp: number; ore: number; herbs: number }): string {
  return [[credits, "credits"], [ore, "ore"], [herbs, "herbs"], [xp, "XP"]]
    .filter(([amount]) => Number(amount) > 0)
    .map(([amount, unit]) => `${count(Number(amount))} ${unit}`)
    .join(", ");
}

function toReceipt(trip: Expedition): ReceiptData {
  const key = findKey(trip);
  const isEmpty = key === "empty" || key === "miss";
  const gains: Line[] = [
    { label: "Credits", value: trip.creditsGained },
    { label: "Ore", value: trip.oreGained },
    { label: "Herbs", value: trip.herbsGained },
    { label: "XP", value: trip.xpGained },
  ].filter(({ value }) => value > 0).map(({ label, value }) => ({ label, value: plus(value) }));
  return {
    id: resultId(),
    title: PLACES[key],
    note: isEmpty ? "Nothing to bring home this time." : undefined,
    stamp: isEmpty ? "Empty" : "Found",
    isGood: !isEmpty,
    lines: [...gains, { label: "Left", value: `${trip.motivationLeft} motivation, ${trip.fuelLeft} fuel` }],
  };
}

export function ExplorationClient({ motivation: firstMotivation, fuel: firstFuel, serverNow }: Props) {
  const router = useRouter();
  const motivation = useMotivation(firstMotivation, serverNow);
  const [fuelSeed, setFuelSeed] = useState(firstFuel);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [trip, setTrip] = useState<{ data: Expedition; receipt: ReceiptData } | null>(null);
  const [times, setTimes] = useState<Partial<Record<FindKey, number>>>({});

  const fuel = fuelAt(fuelSeed, motivation.now);
  const fuelShortage = fuel < FUEL_COST
    ? `You need ${FUEL_COST} fuel and have ${fuel}. You will have enough in ${waitText(msUntilFuel(fuelSeed, FUEL_COST, motivation.now))}.`
    : null;

  async function explore() {
    setIsBusy(true);
    setError(null);
    const reply = await postErrand<Expedition>("/api/game/exploration");
    setIsBusy(false);
    if (!reply.ok) {
      setTrip(null);
      setError(reply.error);
      return;
    }
    const { data } = reply;
    const key = findKey(data);
    setTrip({ data, receipt: toReceipt(data) });
    motivation.settle(data.motivationLeft);
    setFuelSeed({ value: data.fuelLeft, at: Date.now() });
    setTimes((current) => ({ ...current, [key]: (current[key] ?? 0) + 1 }));
    router.refresh();
  }

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
      <ErrandSheet
        form="Form 31"
        subject="Expedition request"
        title="Send your ship out"
        intro="You cannot choose where it ends up. Every trip gives some XP."
        costs={[
          { label: "One trip takes", value: `${MOTIVATION_COST} motivation, ${FUEL_COST} fuel` },
          { label: "You have", value: `${motivation.have} motivation, ${fuel} fuel` },
        ]}
        receipt={trip?.receipt ?? null}
        button={trip ? "Go out again" : "Start the trip"}
        busyLabel="Flying"
        isBusy={isBusy}
        blocked={motivation.shortage(MOTIVATION_COST) ?? fuelShortage}
        error={error}
        onRun={explore}
      >
        {trip && trip.data.oreGained > 0 ? <Link href="/primaris/refinery" className={actionButtonClass()}>Sell your ore</Link> : null}
        {trip && trip.data.herbsGained > 0 ? <Link href="/house" className={actionButtonClass()}>Use a herb to heal</Link> : null}
      </ErrandSheet>
      <FindList
        title="What is out there"
        note={`Fuel comes back by itself, up to ${FUEL_CAP}.`}
        latest={trip ? findKey(trip.data) : null}
        finds={EVENTS.map((event) => ({ key: event.key, name: PLACES[event.key], pays: payText(event), chance: chanceText(event), times: times[event.key] ?? 0 }))}
      />
    </div>
  );
}
