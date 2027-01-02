"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { SheetNotes } from "@/components/game/errand/errand-sheet";
import { count, plus, postErrand } from "@/components/game/errand/post";
import { Lines, Receipt, resultId, type ReceiptData } from "@/components/game/errand/receipt";
import { waitText } from "@/components/game/errand/regen";
import { useArrival } from "@/components/game/errand/use-arrival";
import { ActionButton, actionButtonClass } from "@/components/ui/action-button";
import { Paper } from "@/components/ui/paper";
import { useNow } from "@/components/use-now";

interface Claim { creditsClaimed: number; xpClaimed: number; credits: number }

/** `lastClaim` is epoch ms, or null before the first collection. */
interface Props { level: number; lastClaim: number | null; serverNow: number }

const HOUR_MS = 3_600_000;
const COOLDOWN_MS = 24 * HOUR_MS;

/** What one collection pays at a level, as the outpost route works it out. */
const supplies = (level: number) => ({ credits: 50 + level * 10, xp: 10 + level * 2 });

export function OutpostClient({ level, lastClaim, serverNow }: Props) {
  const router = useRouter();
  const now = useNow(serverNow);
  const [readyAt, setReadyAt] = useState(lastClaim === null ? 0 : lastClaim + COOLDOWN_MS);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<ReceiptData | null>(null);
  const receiptRef = useArrival(receipt);

  // The clock ticks slowly, so right after collecting it can still be behind.
  const left = Math.min(COOLDOWN_MS, Math.max(0, readyAt - now));
  const isWaiting = left > 0;
  const pays = supplies(level);

  async function collect() {
    setIsBusy(true);
    setError(null);
    const reply = await postErrand<Claim>("/api/game/outpost");
    setIsBusy(false);
    if (!reply.ok) {
      // Collected in another tab: the refusal says how many hours are left.
      const hours = /(\d+)h/.exec(reply.error)?.[1];
      if (hours) setReadyAt(Date.now() + Number(hours) * HOUR_MS);
      setError(hours ? "These supplies were already collected." : reply.error);
      return;
    }
    const { creditsClaimed, xpClaimed, credits } = reply.data;
    setReadyAt(Date.now() + COOLDOWN_MS);
    setReceipt({
      id: resultId(),
      title: "Today's supplies",
      stamp: "Collected",
      isGood: true,
      lines: [{ label: "Credits", value: plus(creditsClaimed) }, { label: "XP", value: plus(xpClaimed) }, { label: "Your credits", value: count(credits) }],
    });
    router.refresh();
  }

  return (
    <Paper form="Form 40" subject="Supply slip">
      <div ref={receiptRef} role="status" tabIndex={-1} className="scroll-mt-20 outline-none">{receipt ? <Receipt {...receipt} /> : null}</div>
      {receipt ? null : (
        <>
          <h2 className="text-[20px] font-semibold leading-snug">{isWaiting ? "The next supplies are on their way" : "Your supplies are here"}</h2>
          <p className="mt-1 max-w-[52ch] text-[14px]">The higher your level, the more you get. You are level {level}.</p>
          <Lines rows={[{ label: "Credits", value: plus(pays.credits) }, { label: "XP", value: plus(pays.xp) }]} className="mt-4" />
        </>
      )}
      {isWaiting ? (
        <div className="mt-4">
          <div aria-hidden="true" className="h-2.5 overflow-hidden rounded-chip bg-[rgb(var(--t-paper-edge))]">
            <div className="h-full origin-left bg-[rgb(var(--t-paper-ink))]" style={{ transform: `scaleX(${1 - Math.min(1, left / COOLDOWN_MS)})` }} />
          </div>
          <p className="mt-2 text-[18px] font-semibold">Ready in {waitText(left)}</p>
        </div>
      ) : null}
      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        {isWaiting && !isBusy ? null : (
          <ActionButton variant="primary" className="sm:min-w-[13rem]" onClick={collect} loading={isBusy} loadingLabel="Collecting">Collect supplies</ActionButton>
        )}
        {isWaiting ? (
          <>
            <Link href="/bank" className={actionButtonClass()}>Put credits in the bank</Link>
            <Link href="/primaris/mining-rig" className={actionButtonClass()}>Earn more at the Mining Rig</Link>
          </>
        ) : null}
      </div>
      <SheetNotes blocked={null} error={error} />
    </Paper>
  );
}
