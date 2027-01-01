"use client";

import {
  HERO_DUPLICATE_XP,
  HERO_MAX_ROSTER,
  RARITY_DISPLAY,
  heroBonusDisplay,
  type HeroTemplate,
} from "@/lib/hero-data";
import { OFFER_CYCLE_DAYS, OFFER_RARITY_DAYS, type MechaOffer } from "@/lib/mecha-offer";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ActionButton } from "@/components/ui/action-button";
import { Panel } from "@/components/ui/panel";
import { SectionHeader } from "@/components/ui/section-header";
import type { HeroRecord } from "./heroes-client";
import { MechaPortrait } from "./mecha-portrait";

const REFRESH_MARGIN_MS = 1_000;
const STALE_STATUSES = new Set([409, 429]);

interface Props {
  offer: MechaOffer;
  pickedToday: boolean;
  msUntilNextOffer: number;
  ownedSlugs: string[];
  onPicked: (hero: HeroRecord) => void;
}

/** Today's three mechas and the one free pick. Remount it (key = day) for a new set. */
export function TodaysMechas({ offer, pickedToday, msUntilNextOffer, ownedSlugs, onPicked }: Props) {
  const router = useRouter();
  const [pendingSlug, setPendingSlug] = useState<string | null>(null);
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const isDone = pickedToday || result !== null;
  const isRosterFull = ownedSlugs.length >= HERO_MAX_ROSTER;

  // A page left open overnight shows the new set.
  useEffect(() => {
    const id = setTimeout(() => router.refresh(), msUntilNextOffer + REFRESH_MARGIN_MS);
    return () => clearTimeout(id);
  }, [msUntilNextOffer, router]);

  async function pick(mecha: HeroTemplate) {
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
        setError(data.error ?? "Could not add this mecha. Try again.");
        if (STALE_STATUSES.has(res.status)) router.refresh();
        return;
      }
      onPicked({ ...data.hero, template: data.template });
      setResult(
        data.isNew
          ? `${mecha.name} joined your roster. Activate it below to use it in fights.`
          : `${mecha.name} gained ${data.xpGain} XP.`
      );
    } catch {
      setError("Connection error. Reload the page to check your roster.");
    } finally {
      setPendingSlug(null);
    }
  }

  return (
    <section aria-labelledby="todays-mechas-title" className="space-y-3">
      <SectionHeader id="todays-mechas-title" level={2} eyebrow="One free pick a day" title="Today's mechas" />
      <p className="text-[13px] text-ink-muted">
        {isDone ? "You have picked today. New mechas come at midnight Hong Kong time." : "Choose one to keep. It is free."}
      </p>
      {!isDone && isRosterFull && (
        <p className="text-[13px] text-warning">
          Your roster is full ({HERO_MAX_ROSTER} max). Release a reserve mecha below to make room.
        </p>
      )}
      <p role="status" className={result ? "text-[13px] text-success" : "sr-only"}>{result}</p>
      {error && <p role="alert" className="text-[13px] text-danger">{error}</p>}

      {!isDone && (
        <ul className="grid gap-3 sm:grid-cols-3">
          {offer.mechas.map((mecha) => (
            <li key={mecha.slug}>
              <Panel as="div" padding="sm" className={`rarity-${mecha.rarity} flex h-full flex-col gap-3`}>
                <div className="flex gap-3 sm:flex-col">
                  <MechaPortrait slug={mecha.slug} rarity={mecha.rarity} alt="" size="md" />
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold rarity-text">{mecha.name}</h3>
                    <p className="mt-0.5 font-mono text-[12px] text-success">{heroBonusDisplay(mecha, 1)} in fights</p>
                    <p className="mt-1 text-[12px] text-ink-muted">{mecha.description}</p>
                  </div>
                </div>
                <div className="mt-auto space-y-2">
                  {ownedSlugs.includes(mecha.slug) && (
                    <p className="text-[12px] text-ink-muted">You have this one. Picking it gives it {HERO_DUPLICATE_XP} XP.</p>
                  )}
                  <ActionButton
                    variant="primary"
                    size="sm"
                    block
                    onClick={() => pick(mecha)}
                    disabled={pendingSlug !== null || isRosterFull}
                    loading={pendingSlug === mecha.slug}
                    loadingLabel="Adding"
                    aria-label={`Pick ${mecha.name}`}
                  >
                    Pick
                  </ActionButton>
                </div>
              </Panel>
            </li>
          ))}
        </ul>
      )}
      <p className="text-[12px] text-ink-faint">
        All three are {RARITY_DISPLAY[offer.rarity].label} today. Every {OFFER_CYCLE_DAYS} days there are {OFFER_RARITY_DAYS.common} Common,{" "}
        {OFFER_RARITY_DAYS.rare} Rare, {OFFER_RARITY_DAYS.epic} Epic and {OFFER_RARITY_DAYS.legendary} Legendary days.
      </p>
    </section>
  );
}
