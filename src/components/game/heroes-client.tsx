"use client";

import { useState } from "react";
import { HERO_MAX_ACTIVE, HERO_MAX_ROSTER, type HeroTemplate } from "@/lib/hero-data";
import type { MechaOffer } from "@/lib/mecha-offer";
import { cx } from "@/components/ui/cx";
import { Panel } from "@/components/ui/panel";
import { MechaCard } from "./mecha-card";
import { TodaysMechas } from "./todays-mechas";

export interface HeroRecord {
  id: string;
  heroSlug: string;
  level: number;
  xp: number;
  active: boolean;
  createdAt: string;
  template: HeroTemplate | null;
}

interface Props {
  initialHeroes: HeroRecord[];
  offer: MechaOffer;
  pickedToday: boolean;
  msUntilNextOffer: number;
}

/** Few mechas stand larger, so the row is always full. */
function bayGrid(count: number): string {
  const columns = count >= 4 ? "lg:grid-cols-4" : count === 3 ? "lg:grid-cols-3" : "";
  return cx("mt-4 grid gap-x-5 gap-y-8 sm:grid-cols-2", columns);
}

function EmptyBay({ text }: { text: string }) {
  return <li className="flex min-h-[96px] items-center justify-center rounded-control border border-dashed border-edge-strong p-4 text-center text-[16px] text-ink-muted sm:h-80">{text}</li>;
}

const emptyBays = (count: number) => Array.from({ length: count }, (_, index) => <EmptyBay key={index} text="Empty place" />);

const post = (url: string, body: Record<string, unknown>) =>
  fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

export default function HeroesClient({ initialHeroes, offer, pickedToday, msUntilNextOffer }: Props) {
  const [heroes, setHeroes] = useState(initialHeroes);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<{ id: string; text: string } | null>(null);
  const [news, setNews] = useState("");
  const squad = heroes.filter((hero) => hero.active);
  const reserve = heroes.filter((hero) => !hero.active);
  const isSquadFull = squad.length >= HERO_MAX_ACTIVE;

  const addPicked = (picked: HeroRecord) =>
    setHeroes((prev) => (prev.some((h) => h.id === picked.id) ? prev.map((h) => (h.id === picked.id ? picked : h)) : [...prev, picked]));

  async function toggle(hero: HeroRecord, name: string) {
    if (busyId) return;
    setBusyId(hero.id);
    setError(null);
    try {
      const res = await post("/api/game/heroes", { heroId: hero.id, active: !hero.active });
      const data = await res.json();
      if (!res.ok) {
        setError({ id: hero.id, text: data.error ?? "That did not go through. Try again." });
        return;
      }
      setHeroes((prev) => prev.map((h) => (h.id === hero.id ? { ...data.hero, template: data.template } : h)));
      setNews(hero.active ? `${name} is resting.` : `${name} is in your squad.`);
    } catch {
      setError({ id: hero.id, text: "Connection error. Try again." });
    } finally {
      setBusyId(null);
    }
  }

  async function release(hero: HeroRecord, name: string) {
    if (busyId) return;
    if (!confirm(`Release ${name} (level ${hero.level})? It leaves for good, along with its level and XP.`)) return;
    setBusyId(hero.id);
    setError(null);
    try {
      const res = await post("/api/game/heroes/release", { heroId: hero.id });
      const data = await res.json();
      if (!res.ok) {
        setError({ id: hero.id, text: data.error ?? "It was not released. Try again." });
        return;
      }
      setHeroes((prev) => prev.filter((h) => h.id !== hero.id));
      setNews(`${name} was released.`);
    } catch {
      setError({ id: hero.id, text: "Connection error. Reload the page to check your mechas." });
    } finally {
      setBusyId(null);
    }
  }

  const card = (hero: HeroRecord) => (
    <MechaCard key={hero.id} record={hero} isSquadFull={isSquadFull} isBusy={busyId === hero.id} isHeld={busyId !== null} error={error?.id === hero.id ? error.text : null} onToggle={toggle} onRelease={release} />
  );

  return (
    <div className="space-y-5">
      <TodaysMechas key={offer.day} offer={offer} pickedToday={pickedToday} msUntilNextOffer={msUntilNextOffer} ownedSlugs={heroes.map((hero) => hero.heroSlug)} onPicked={addPicked} />
      <p role="status" className="sr-only">{news}</p>

      <Panel aria-labelledby="squad-title">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6">
          <h2 id="squad-title" className="text-[18px] font-semibold text-ink">Your squad</h2>
          <p className="text-[16px] tabular-nums text-ink-muted">{squad.length} of {HERO_MAX_ACTIVE}</p>
        </div>
        {squad.length === 0
          ? <p className="mt-2 text-[16px] text-ink-muted">{heroes.length === 0 ? "You have no mechas yet. Pick your first one above." : "Nobody is helping you yet. Add a mecha from your hangar below."}</p>
          : <ul className={bayGrid(HERO_MAX_ACTIVE)}>{squad.map(card)}{emptyBays(HERO_MAX_ACTIVE - squad.length)}</ul>}
      </Panel>

      {reserve.length > 0 ? (
        <Panel aria-labelledby="hangar-title">
          <div className="flex flex-wrap items-baseline justify-between gap-x-6">
            <h2 id="hangar-title" className="text-[18px] font-semibold text-ink">Hangar</h2>
            <p className="text-[16px] tabular-nums text-ink-muted">{heroes.length} of {HERO_MAX_ROSTER} mechas owned</p>
          </div>
          {isSquadFull ? <p className="mt-1 text-[14px] text-ink-muted">Your squad is full. Rest one to add another.</p> : null}
          <ul className={bayGrid(Math.max(reserve.length, 2))}>
            {reserve.map(card)}
            {reserve.length === 1 ? <EmptyBay text="You can pick one more each day" /> : null}
          </ul>
        </Panel>
      ) : null}
    </div>
  );
}
