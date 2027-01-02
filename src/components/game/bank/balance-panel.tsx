import { whole } from "@/components/game/sheet/amount";
import { ActionButton } from "@/components/ui/action-button";
import { Panel } from "@/components/ui/panel";
import type { Accounts, BankTab } from "./types";

interface Notice { key: string; text: string; tab: BankTab; button: string }

interface BalancePanelProps {
  accounts: Accounts;
  isBondReady: boolean;
  readyInvestments: number;
  current: BankTab;
  isLocked: boolean;
  onOpen: (tab: BankTab) => void;
}

/** What could be lost, what is safe, and anything waiting at another desk. */
export function BalancePanel({ accounts, isBondReady, readyInvestments, current, isLocked, onOpen }: BalancePanelProps) {
  const notices: Notice[] = [
    ...(accounts.loan > 0 ? [{ key: "loan", text: `You owe the bank ${whole(accounts.loan)} credits.`, tab: "loan" as const, button: "Pay it back" }] : []),
    ...(isBondReady ? [{ key: "bond", text: "Your bond is ready to collect.", tab: "bond" as const, button: "Open your bond" }] : []),
    ...(readyInvestments > 0 ? [{ key: "wealth", text: readyInvestments === 1 ? "An investment is ready to collect." : `${readyInvestments} investments are ready to collect.`, tab: "wealth" as const, button: "Open Wealth" }] : []),
  ].filter((notice) => notice.tab !== current);

  return (
    <Panel padding="none">
      <dl className="grid grid-cols-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
        <Balance label="You carry" value={accounts.credits} note="Losing a fight can take some" />
        <Balance label="In the vault" value={accounts.bank} note="Safe when you lose" className="border-l border-edge" />
        <Balance label="Sovereigns" value={accounts.tokens} note="Money for investments" className="col-span-2 border-t border-edge sm:col-span-1 sm:border-l sm:border-t-0" />
      </dl>
      {notices.map((notice) => (
        <div key={notice.key} className="flex flex-wrap items-center justify-between gap-3 border-t border-edge px-4 py-3">
          <p className="text-[16px] text-ink">{notice.text}</p>
          <ActionButton size="sm" disabled={isLocked} onClick={() => onOpen(notice.tab)}>{notice.button}</ActionButton>
        </div>
      ))}
    </Panel>
  );
}

function Balance({ label, value, note, className = "" }: { label: string; value: number; note: string; className?: string }) {
  return (
    <div className={`flex min-w-0 flex-col p-4 ${className}`}>
      <dt className="text-[14px] text-ink-muted">{label}</dt>
      <dd className="text-[22px] font-semibold leading-tight tabular-nums text-ink [overflow-wrap:anywhere] sm:text-[28px]">{whole(value)}</dd>
      <dd className="mt-1 text-[14px] text-ink-muted">{note}</dd>
    </div>
  );
}
