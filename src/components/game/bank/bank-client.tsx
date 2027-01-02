"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { ResultSheet } from "@/components/game/sheet/sheet-parts";
import { ActionButton, actionButtonClass } from "@/components/ui/action-button";
import { useNow } from "@/components/use-now";
import { BalancePanel } from "./balance-panel";
import { BankTabs, PANEL_ID, tabId } from "./bank-tabs";
import { BondTab } from "./bond-tab";
import { LoanTab } from "./loan-tab";
import { SendTab } from "./send-tab";
import { SovereignsTab } from "./sovereigns-tab";
import type { Accounts, BankTab } from "./types";
import { useBank } from "./use-bank";
import { VaultTab } from "./vault-tab";
import { WealthPositions } from "./wealth-positions";
import { WealthTab } from "./wealth-tab";

const TABS: readonly { key: BankTab; label: string; /** On the button under a receipt. */ again: string }[] = [
  { key: "vault", label: "Vault", again: "Make another request" },
  { key: "send", label: "Send", again: "Send more credits" },
  { key: "loan", label: "Loan", again: "Back to loans" },
  { key: "bond", label: "Bond", again: "Back to bonds" },
  { key: "sovereigns", label: "Sovereigns", again: "Buy or sell more" },
  { key: "wealth", label: "Wealth", again: "Make another investment" },
];

interface BankClientProps {
  initial: Accounts;
  buyRate: number;
  sellRate: number;
  hasVentureCard: boolean;
  /** Server render time (epoch ms), so the first client render matches the server. */
  serverNow: number;
}

export function BankClient({ initial, buyRate, sellRate, hasVentureCard, serverNow }: BankClientProps) {
  const now = useNow(serverNow);
  const desk = useBank(initial, hasVentureCard);
  const [tab, setTab] = useState<BankTab>("vault");
  const panel = useRef<HTMLDivElement>(null);
  const { accounts, receipt } = desk;
  const tabs = TABS.filter(({ key }) => key !== "wealth" || hasVentureCard);
  const isPast = (at: string | null) => at !== null && Date.parse(at) <= now;

  function open(next: BankTab) {
    setTab(next);
    desk.clear();
  }

  /** From a button that is about to disappear, so the focus goes with it. */
  function goTo(next: BankTab) {
    open(next);
    panel.current?.focus();
  }

  return (
    <div className="space-y-4">
      <BalancePanel
        accounts={accounts}
        isBondReady={accounts.bondAmount > 0 && isPast(accounts.bondMaturesAt)}
        readyInvestments={hasVentureCard ? accounts.positions.filter((position) => isPast(position.maturesAt)).length : 0}
        current={tab}
        isLocked={desk.busy !== null}
        onOpen={goTo}
      />
      <BankTabs tabs={tabs} current={tab} isLocked={desk.busy !== null} onPick={open} />
      <div ref={panel} id={PANEL_ID} role="tabpanel" aria-labelledby={tabId(tab)} tabIndex={-1} className="focus:outline-none">
        {receipt ? (
          <ResultSheet form="Form 56" subject="Receipt" title={receipt.title} stamp={receipt.stamp} rows={receipt.lines} note={receipt.note}>
            <ActionButton variant="primary" onClick={() => goTo(tab)}>{TABS.find(({ key }) => key === tab)?.again}</ActionButton>
            {tab === "sovereigns" && hasVentureCard
              ? <ActionButton onClick={() => goTo("wealth")}>Invest them</ActionButton>
              : <Link href="/lobby" className={actionButtonClass()}>Back to the Bridge</Link>}
          </ResultSheet>
        ) : (
          <>
            {tab === "vault" ? <VaultTab desk={desk} /> : null}
            {tab === "send" ? <SendTab desk={desk} /> : null}
            {tab === "loan" ? <LoanTab desk={desk} /> : null}
            {tab === "bond" ? <BondTab desk={desk} now={now} /> : null}
            {tab === "sovereigns" ? <SovereignsTab desk={desk} buyRate={buyRate} sellRate={sellRate} hasVentureCard={hasVentureCard} /> : null}
            {tab === "wealth" ? <WealthTab desk={desk} onGetSovereigns={() => goTo("sovereigns")} /> : null}
          </>
        )}
        {tab === "wealth" ? <WealthPositions desk={desk} now={now} /> : null}
      </div>
    </div>
  );
}
