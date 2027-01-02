"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ResultSheet, SheetNote } from "@/components/game/sheet/sheet-parts";
import sheet from "@/components/game/sheet/sheet.module.css";
import { ActionButton, actionButtonClass } from "@/components/ui/action-button";
import { cx } from "@/components/ui/cx";
import { Panel } from "@/components/ui/panel";
import { Paper } from "@/components/ui/paper";
import { HERO_DUPLICATE_XP, HERO_MAX_ROSTER, RARITY_DISPLAY, type HeroTemplate } from "@/lib/hero-data";
import { OFFER_CYCLE_DAYS, OFFER_RARITY_DAYS, type MechaOffer } from "@/lib/mecha-offer";
import type { HeroRecord } from "./heroes-client";
import { mechaBonusText } from "./mecha-card";
import { MechaPortrait } from "./mecha-portrait";

const REFRESH_MARGIN_MS = 1_000;
const HOUR_MS = 3_600_000;
const STALE_STATUSES = new Set([409, 429]);

interface Props {
  offer: MechaOffer;
  pickedToday: boolean;
  msUntilNextOffer: number;
  ownedSlugs: string[];
  onPicked: (hero: HeroRecord) => void;
}

interface Picked { mecha: HeroTemplate; isNew: boolean; xpGain: number }

/** Today's three mechas and the one free pick. Remount it (key = day) for a new set. */
export function TodaysMechas({ offer, pickedToday, msUntilNextOffer, ownedSlugs, onPicked }: Props) {
  const router = useRouter();
  const [pendingSlug, setPendingSlug] = useState<string | null>(null);
  const [picked, setPicked] = useState<Picked | null>(null);
  const [error, setError] = useState<string | null>(null);
  const isFull = ownedSlugs.length >= HERO_MAX_ROSTER;

  // A page left open overnight shows the new set.
  useEffect(() => {
    const id = setTimeout(() => router.refresh(), msUntilNextOffer + REFRESH_MARGIN_MS);
    return () => clearTimeout(id);
  }, [msUntilNextOffer, router]);

  async function pick(mecha: HeroTemplate) {
    if (pendingSlug) return;
    setPendingSlug(mecha.slug);
    setError(null);
    try {
      const res = await fetch("/api/game/heroes/pack", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ heroSlug: mecha.slug, day: offer.day }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "It was not added. Try again.");
        if (STALE_STATUSES.has(res.status)) router.refresh();
        return;
      }
      onPicked({ ...data.hero, template: data.template });
      setPicked({ mecha, isNew: data.isNew, xpGain: data.xpGain });
    } catch {
      setError("Connection error. Reload the page to check your mechas.");
    } finally {
      setPendingSlug(null);
    }
  }

  if (picked) {
    return (
      <ResultSheet
        form="Form 63"
        subject="Mecha request"
        title={picked.isNew ? `${picked.mecha.name} is yours` : `${picked.mecha.name} gained ${picked.xpGain} XP`}
        stamp="Approved"
        note={picked.isNew ? "Add it to your squad and it helps in every fight." : "You already had this one."}
      >
        <a href="#squad-title" className={actionButtonClass({ variant: "primary" })}>See your mechas</a>
      </ResultSheet>
    );
  }

  if (pickedToday) {
    const hours = Math.ceil(msUntilNextOffer / HOUR_MS);
    return (
      <Panel>
        <h2 className="text-[18px] font-semibold text-ink">You have picked today</h2>
        <p className="mt-1 text-[16px] text-ink-muted">Three new mechas come at midnight, Hong Kong time. That is in {hours === 1 ? "less than an hour" : `about ${hours} hours`}.</p>
        {error ? <p role="alert" className="mt-2 text-[16px] text-danger">{error}</p> : null}
      </Panel>
    );
  }

  return (
    <Paper form="Form 63" subject="Mecha request">
      <h2 className={sheet.sheetTitle}>Pick one to keep. It is free.</h2>
      {isFull || error ? <div className="mt-2"><SheetNote error={error} reason={`You own ${HERO_MAX_ROSTER} mechas, which is the most allowed. Release one below first.`} /></div> : null}
      <ul className="mt-4 grid gap-x-6 gap-y-6 sm:grid-cols-3">
        {offer.mechas.map((mecha) => (
          <li key={mecha.slug} className="flex flex-col gap-3">
            <div className="flex gap-3 sm:flex-col">
              <MechaPortrait slug={mecha.slug} rarity={mecha.rarity} alt="" size="lg" className="max-sm:h-24 max-sm:w-24 sm:w-full" />
              <div className="min-w-0">
                <h3 className="text-[18px] font-semibold leading-tight">{mecha.name}</h3>
                <p className="mt-1 text-[16px] font-semibold tabular-nums">{mechaBonusText(mecha, 1)}</p>
                <p className={cx(sheet.faint, "text-[14px]")}>
                  {ownedSlugs.includes(mecha.slug) ? `You have this one. Picking it gives it ${HERO_DUPLICATE_XP} XP.` : "Grows with each level"}
                </p>
              </div>
            </div>
            <ActionButton variant="primary" block className="mt-auto" onClick={() => pick(mecha)} disabled={isFull || (pendingSlug !== null && pendingSlug !== mecha.slug)} loading={pendingSlug === mecha.slug} loadingLabel="Adding" aria-label={isFull ? `No room for ${mecha.name}` : `Pick ${mecha.name}`}>
              {isFull ? "No room" : "Pick this one"}
            </ActionButton>
          </li>
        ))}
      </ul>
      <p className={cx(sheet.faint, "mt-4 text-[14px]")}>
        All three are {RARITY_DISPLAY[offer.rarity].label} today. Every {OFFER_CYCLE_DAYS} days you get {OFFER_RARITY_DAYS.common} Common, {OFFER_RARITY_DAYS.rare} Rare, {OFFER_RARITY_DAYS.epic} Epic and {OFFER_RARITY_DAYS.legendary} Legendary days.
      </p>
    </Paper>
  );
}
