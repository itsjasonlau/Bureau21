"use client";

import { useState } from "react";
import { ErrandSheet } from "@/components/game/errand/errand-sheet";
import { FindList } from "@/components/game/errand/find-list";
import { chanceText, type CatchOdds } from "@/components/game/errand/odds";
import { count, plus, postErrand } from "@/components/game/errand/post";
import { resultId, type ReceiptData } from "@/components/game/errand/receipt";
import type { MotivationSeed } from "@/components/game/errand/regen";
import { useMotivation } from "@/components/game/errand/use-motivation";
import { FISHING_BALANCE } from "@/lib/balance";

interface Cast { catchName: string; catchValue: number; totalFish: number; credits: number; motivationLeft: number }

interface Props { motivation: MotivationSeed; fish: number; odds: readonly CatchOdds[]; serverNow: number }

const COST = FISHING_BALANCE.MOTIVATION_COST;

function toReceipt({ catchName, catchValue, credits, motivationLeft }: Cast): ReceiptData {
  const isCatch = catchValue > 0;
  return {
    id: resultId(),
    title: isCatch ? catchName : "Nothing on the line",
    stamp: isCatch ? "Caught" : "No catch",
    isGood: isCatch,
    lines: [
      ...(isCatch ? [{ label: "Sold for", value: `${plus(catchValue)} credits` }] : []),
      { label: "Your credits", value: count(credits) },
      { label: "Motivation left", value: motivationLeft },
    ],
  };
}

export function FishingHutClient({ motivation: firstMotivation, fish: firstFish, odds, serverNow }: Props) {
  const motivation = useMotivation(firstMotivation, serverNow);
  const [fish, setFish] = useState(firstFish);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [latest, setLatest] = useState<{ name: string; receipt: ReceiptData } | null>(null);
  const [times, setTimes] = useState<Readonly<Record<string, number>>>({});

  async function cast() {
    setIsBusy(true);
    setError(null);
    const reply = await postErrand<Cast>("/api/game/fishing");
    setIsBusy(false);
    if (!reply.ok) {
      setLatest(null);
      setError(reply.error);
      return;
    }
    const { data } = reply;
    setLatest({ name: data.catchName, receipt: toReceipt(data) });
    setFish(data.totalFish);
    motivation.settle(data.motivationLeft);
    setTimes((current) => ({ ...current, [data.catchName]: (current[data.catchName] ?? 0) + 1 }));
  }

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
      <ErrandSheet
        form="Form 27"
        subject="Fishing permit"
        title="One line, one catch"
        intro="Whatever you catch is sold for you straight away."
        costs={[
          { label: "One cast takes", value: `${COST} motivation` },
          { label: "You have", value: `${motivation.have} motivation` },
        ]}
        receipt={latest?.receipt ?? null}
        button={latest ? "Cast again" : "Cast your line"}
        busyLabel="Waiting for a bite"
        isBusy={isBusy}
        blocked={motivation.shortage(COST)}
        error={error}
        onRun={cast}
      />
      <FindList
        title="What bites here"
        note={fish === 0 ? "You have not caught a fish yet." : `You have caught ${count(fish)} fish in all.`}
        latest={latest?.name ?? null}
        finds={odds.map((row) => ({
          key: row.name,
          name: row.name,
          pays: row.credits > 0 ? `${count(row.credits)} credits` : "No credits",
          chance: chanceText(row),
          times: times[row.name] ?? 0,
        }))}
      />
    </div>
  );
}
