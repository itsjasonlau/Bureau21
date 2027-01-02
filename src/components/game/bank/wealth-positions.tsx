"use client";

import { formatGameDate, formatGameDateTime } from "@/components/format";
import { whole } from "@/components/game/sheet/amount";
import { ActionButton } from "@/components/ui/action-button";
import { Panel } from "@/components/ui/panel";
import { daysLeft, earlyExit, standing, termYield, wealthPosition } from "./bank-math";
import type { WealthPosition } from "./types";
import type { BankDesk } from "./use-bank";

export function WealthPositions({ desk, now }: { desk: BankDesk; now: number }) {
  const { positions } = desk.accounts;
  if (positions.length === 0) return null;
  return (
    <Panel className="mt-4">
      <h2 className="text-[18px] font-semibold text-ink">Your investments</h2>
      <ul className="divide-y divide-edge">
        {positions.map((position) => <Position key={position.id} desk={desk} position={position} now={now} />)}
      </ul>
    </Panel>
  );
}

function Position({ desk, position, now }: { desk: BankDesk; position: WealthPosition; now: number }) {
  const { id, name, amount, rate, days } = position;
  const at = standing(wealthPosition(position), new Date(position.maturesAt), new Date(now));
  const exit = earlyExit(amount);

  function leaveEarly() {
    const question = `Close ${name} early?\n\nYou get ${whole(exit.payout)} Sovereigns back.\nThe bank keeps ${whole(exit.penalty)} (15%).\nYou lose any interest you have not claimed.`;
    if (confirm(question)) void desk.askWealth("early_withdraw", undefined, { investmentId: id });
  }

  return (
    <li className="py-4 last:pb-0">
      <div className="flex items-baseline justify-between gap-4">
        <h3 className="text-[16px] font-semibold text-ink">{name}</h3>
        <p className="text-[18px] font-semibold tabular-nums text-ink">{whole(amount)}</p>
      </div>
      <div className="mt-0.5 flex flex-wrap justify-between gap-x-4 text-[14px] text-ink-muted">
        <p>{at.isReady ? "Ready to collect" : `${daysLeft(days, at.daysDone)}, until ${formatGameDate(position.maturesAt)}`}</p>
        <p className="tabular-nums">+{whole(termYield(amount, rate))} in total</p>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {at.isReady ? (
          <ActionButton variant="primary" onClick={() => desk.askWealth("collect_investment", undefined, { investmentId: id })} disabled={desk.isHeld(`collect_investment:${id}`)} loading={desk.busy === `collect_investment:${id}`} loadingLabel="One moment">
            Collect {whole(at.payout)}
          </ActionButton>
        ) : (
          <>
            <ActionButton onClick={() => desk.askWealth("claim_yield", undefined, { investmentId: id })} disabled={at.claim < 1 || desk.isHeld(`claim_yield:${id}`)} loading={desk.busy === `claim_yield:${id}`} loadingLabel="One moment">
              Claim {whole(at.claim)} interest
            </ActionButton>
            <ActionButton variant="danger" onClick={leaveEarly} disabled={desk.isHeld(`early_withdraw:${id}`)} loading={desk.busy === `early_withdraw:${id}`} loadingLabel="One moment" aria-label={`Close ${name} early`}>Close early</ActionButton>
          </>
        )}
      </div>
      {!at.isReady && at.claim < 1 && at.nextPayAt ? (
        <p className="mt-2 text-[14px] text-ink-muted">Interest is added once a day. Next time: {formatGameDateTime(at.nextPayAt)}, Hong Kong time.</p>
      ) : null}
    </li>
  );
}
