"use client";

import { useState } from "react";
import Link from "next/link";
import { ErrandSheet } from "@/components/game/errand/errand-sheet";
import { count, plus, postErrand } from "@/components/game/errand/post";
import { resultId, type ReceiptData } from "@/components/game/errand/receipt";
import type { MotivationSeed } from "@/components/game/errand/regen";
import { useMotivation } from "@/components/game/errand/use-motivation";
import { Panel } from "@/components/ui/panel";
import { CREDITS_PER_ORE, MINING_BALANCE } from "@/lib/balance";

interface Dig { oreGained: number; creditsGained: number; find: string; totalOre: number; motivationLeft: number }

interface Props { motivation: MotivationSeed; ore: number; serverNow: number }

const { MOTIVATION_COST, ORE_MIN, ORE_MAX, CONTRACT_CREDITS_MIN, CONTRACT_CREDITS_MAX, FINDS } = MINING_BALANCE;
const LUCKY = FINDS.filter((find) => find.ore > 0);
const LUCKY_ONE_IN = Math.round(1 / LUCKY.reduce((sum, find) => sum + find.chance, 0));

/** The reply tells which find it was only in its text. */
const findOf = ({ find }: Dig) => FINDS.find(({ text }) => find.startsWith(text));

function toReceipt(dig: Dig): ReceiptData {
  const key = findOf(dig)?.key;
  const isLucky = LUCKY.some((find) => find.key === key);
  return {
    id: resultId(),
    title: key === "rare_vein" ? "You hit a rare vein" : key === "rich_deposit" ? "You hit a rich deposit" : "A normal dig",
    stamp: isLucky ? "Jackpot" : "Paid",
    isGood: true,
    lines: [
      { label: "Ore", value: plus(dig.oreGained) },
      { label: "Credits", value: plus(dig.creditsGained) },
      { label: "Motivation left", value: dig.motivationLeft },
    ],
  };
}

export function MiningRigClient({ motivation: firstMotivation, ore: firstOre, serverNow }: Props) {
  const motivation = useMotivation(firstMotivation, serverNow);
  const [ore, setOre] = useState(firstOre);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<ReceiptData | null>(null);

  async function dig() {
    setIsBusy(true);
    setError(null);
    const reply = await postErrand<Dig>("/api/game/mining");
    setIsBusy(false);
    if (!reply.ok) {
      setReceipt(null);
      setError(reply.error);
      return;
    }
    setReceipt(toReceipt(reply.data));
    setOre(reply.data.totalOre);
    motivation.settle(reply.data.motivationLeft);
  }

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
      <ErrandSheet
        form="Form 26"
        subject="Dig order"
        title={`${ORE_MIN} to ${ORE_MAX} ore, and ${CONTRACT_CREDITS_MIN} to ${CONTRACT_CREDITS_MAX} credits`}
        intro={`That is a normal dig. About 1 dig in ${LUCKY_ONE_IN} hits something richer.`}
        costs={[
          { label: "One dig takes", value: `${MOTIVATION_COST} motivation` },
          { label: "You have", value: `${motivation.have} motivation` },
        ]}
        receipt={receipt}
        button={receipt ? "Dig again" : "Start digging"}
        busyLabel="Digging"
        isBusy={isBusy}
        blocked={motivation.shortage(MOTIVATION_COST)}
        error={error}
        onRun={dig}
      />
      <OreStore ore={ore} />
    </div>
  );
}

const USES: readonly { href: string; name: string; does: (ore: number) => string }[] = [
  { href: "/station/shipyard#smelter", name: "Smelter", does: () => "Turn ore into alloy, then build warships with it" },
  { href: "/station/fabrication", name: "Fabrication", does: () => "Make gear out of ore" },
  { href: "/primaris/refinery", name: "Refinery", does: (ore) => (ore > 0 ? `Sell it all for ${count(ore * CREDITS_PER_ORE)} credits` : `Sell ore for ${CREDITS_PER_ORE} credits each`) },
];

/** What the digging is for: the ore held, and the three places that take it. */
function OreStore({ ore }: { ore: number }) {
  return (
    <Panel>
      <h2 className="text-[18px] font-semibold text-ink">Your ore</h2>
      <p className="mt-1 text-[24px] font-semibold tabular-nums text-ink">{count(ore)}</p>
      <ul className="mt-3 divide-y divide-edge border-t border-edge">
        {USES.map(({ href, name, does }) => (
          <li key={href}>
            <Link href={href} className="group block rounded-control py-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent">
              <span className="block text-[15px] font-semibold text-accent underline-offset-4 group-hover:underline">{name}</span>
              <span className="block text-[14px] text-ink-muted">{does(ore)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
