"use client";

import {
  HERO_MAX_ACTIVE,
  HERO_MAX_LEVEL,
  HERO_MAX_ROSTER,
  HERO_TEMPLATES,
  RARITY_DISPLAY,
  heroBonusDisplay,
  heroXpForLevel,
  type HeroTemplate,
} from "@/lib/hero-data";
import type { MechaOffer } from "@/lib/mecha-offer";
import { useCallback, useState } from "react";
import { ActionButton } from "@/components/ui/action-button";
import { SectionHeader } from "@/components/ui/section-header";
import { MechaPortrait } from "./mecha-portrait";
import { TodaysMechas } from "./todays-mechas";

// ─── Types ───────────────────────────────────────────────────────────────────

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

// ─── Single hero card ─────────────────────────────────────────────────────────

function HeroCard({
  record,
  onToggle,
  onRelease,
  activeCount,
  toggling,
}: {
  record: HeroRecord;
  onToggle: (id: string, active: boolean) => void;
  /** Only given for reserve mechas: an active one must be deactivated first. */
  onRelease?: (record: HeroRecord, name: string) => void;
  activeCount: number;
  toggling: string | null;
}) {
  const template = record.template ?? HERO_TEMPLATES.find((t) => t.slug === record.heroSlug);
  if (!template) return null;

  const rd = RARITY_DISPLAY[template.rarity];
  const xpNeeded = heroXpForLevel(record.level);
  const xpPct = record.level >= HERO_MAX_LEVEL ? 100 : Math.min(100, Math.round((record.xp / xpNeeded) * 100));
  const bonusStr = heroBonusDisplay(template, record.level);

  const canActivate = !record.active && activeCount < HERO_MAX_ACTIVE;
  const isToggling = toggling === record.id;

  return (
    <article
      className={`ui-panel rarity-${template.rarity} flex flex-col gap-3 p-3 ${record.active ? "rarity-border ui-panel--glow" : ""}`}
      style={record.active ? ({ "--panel-tone": "var(--rarity)" } as React.CSSProperties) : undefined}
    >
      {/* Header */}
      <div className="flex items-start gap-3">
        <MechaPortrait slug={template.slug} rarity={template.rarity} alt="" size="md" />
        <div className="min-w-0 flex-1">
          <span className="rarity-chip inline-block px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider">
            {rd.label}
          </span>
          <h3 className="mt-1 text-sm font-semibold leading-tight rarity-text">{template.name}</h3>
          <p className="mt-0.5 text-[11px] text-ink-faint">{template.soul} · {template.hull}</p>
          <p className="mt-1.5 font-mono text-[12px] text-success">{bonusStr}</p>
        </div>
      </div>

      {/* Level + XP */}
      <div>
        <div className="mb-1 flex justify-between text-[11px] text-ink-muted">
          <span>Lvl {record.level}{record.level >= HERO_MAX_LEVEL ? " (MAX)" : ""}</span>
          <span className="tabular-nums">
            {record.level >= HERO_MAX_LEVEL ? "MAX" : `${record.xp} / ${xpNeeded} XP`}
          </span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-surface-sunken">
          <div className="rarity-bar h-full rounded-full transition-all" style={{ width: `${xpPct}%` }} />
        </div>
      </div>

      {/* Toggle button */}
      <ActionButton
        onClick={() => onToggle(record.id, !record.active)}
        disabled={isToggling || (!record.active && !canActivate)}
        variant={record.active ? "danger" : "secondary"}
        size="sm"
        block
        className="mt-auto"
      >
        {isToggling ? "…" : record.active ? "Deactivate" : activeCount >= HERO_MAX_ACTIVE ? "Squad Full" : "Activate"}
      </ActionButton>
      {onRelease && (
        <ActionButton
          onClick={() => onRelease(record, template.name)}
          disabled={isToggling}
          variant="danger"
          size="sm"
          block
          aria-label={`Release ${template.name}`}
        >
          Release
        </ActionButton>
      )}
    </article>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

export default function HeroesClient({
  initialHeroes,
  offer,
  pickedToday,
  msUntilNextOffer,
}: Props) {
  const [heroes, setHeroes] = useState<HeroRecord[]>(initialHeroes);
  const [toggling, setToggling] = useState<string | null>(null);
  const [toggleError, setToggleError] = useState<string | null>(null);
  const [releaseError, setReleaseError] = useState<string | null>(null);

  const activeHeroes = heroes.filter((h) => h.active);
  const inactiveHeroes = heroes.filter((h) => !h.active);

  const addPicked = useCallback((picked: HeroRecord) => {
    setHeroes((prev) => (prev.some((h) => h.id === picked.id) ? prev.map((h) => (h.id === picked.id ? picked : h)) : [...prev, picked]));
  }, []);

  const toggleActive = useCallback(async (heroId: string, active: boolean) => {
    setToggling(heroId);
    setToggleError(null);
    try {
      const res = await fetch("/api/game/heroes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ heroId, active }),
      });
      const data = await res.json();
      if (!res.ok) {
        setToggleError(data.error ?? "Could not update hero");
        return;
      }
      const updated: HeroRecord = { ...data.hero, template: data.template };
      setHeroes((prev) => prev.map((h) => (h.id === heroId ? updated : h)));
    } catch {
      setToggleError("Connection error.");
    } finally {
      setToggling(null);
    }
  }, []);

  const releaseHero = useCallback(async (record: HeroRecord, name: string) => {
    if (!confirm(`Release ${name} (level ${record.level})? It leaves your roster for good, along with its level and XP.`)) return;
    setToggling(record.id);
    setReleaseError(null);
    try {
      const res = await fetch("/api/game/heroes/release", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ heroId: record.id }),
      });
      const data = await res.json();
      if (!res.ok) {
        setReleaseError(data.error ?? "Could not release this mecha.");
        return;
      }
      setHeroes((prev) => prev.filter((h) => h.id !== record.id));
    } catch {
      setReleaseError("Connection error. Reload the page to check your roster.");
    } finally {
      setToggling(null);
    }
  }, []);

  return (
    <div className="space-y-6">
      <TodaysMechas
        key={offer.day}
        offer={offer}
        pickedToday={pickedToday}
        msUntilNextOffer={msUntilNextOffer}
        ownedSlugs={heroes.map((h) => h.heroSlug)}
        onPicked={addPicked}
      />

      {/* ── Active Battle Corps ─────────────────────────────────────── */}
      <section aria-labelledby="active-corps-title" className="space-y-3">
        <SectionHeader
          id="active-corps-title"
          level={2}
          eyebrow="Deployed"
          title={`Active Battle Corps (${activeHeroes.length}/${HERO_MAX_ACTIVE})`}
        />
        <div className="grid gap-3 sm:grid-cols-3">
          {Array.from({ length: HERO_MAX_ACTIVE }).map((_, i) => {
            const hero = activeHeroes[i];
            if (hero) {
              return (
                <HeroCard
                  key={hero.id}
                  record={hero}
                  onToggle={toggleActive}
                  activeCount={activeHeroes.length}
                  toggling={toggling}
                />
              );
            }
            return (
              <div
                key={i}
                className="flex min-h-[120px] flex-col items-center justify-center gap-1 rounded-panel border border-dashed border-edge-strong bg-surface-sunken/40 p-4 text-center"
              >
                <span aria-hidden="true" className="text-2xl text-ink-faint">+</span>
                <span className="text-[11px] uppercase tracking-wider text-ink-faint">Empty bay</span>
              </div>
            );
          })}
        </div>
        {toggleError && (
          <p role="alert" className="text-[12px] text-danger">{toggleError}</p>
        )}
      </section>

      {/* ── Full Roster ─────────────────────────────────────────────── */}
      {inactiveHeroes.length > 0 && (
        <section aria-labelledby="reserve-title" className="space-y-3">
          <SectionHeader id="reserve-title" level={2} eyebrow="Hangar" title={`Reserve Roster (${inactiveHeroes.length})`} />
          {heroes.length >= HERO_MAX_ROSTER && (
            <p className="text-[12px] text-warning">
              Your roster is full ({heroes.length}/{HERO_MAX_ROSTER}). Release a reserve mecha to make room for a new one.
            </p>
          )}
          {releaseError && (
            <p role="alert" className="text-[12px] text-danger">{releaseError}</p>
          )}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {inactiveHeroes.map((hero) => (
              <HeroCard
                key={hero.id}
                record={hero}
                onToggle={toggleActive}
                onRelease={releaseHero}
                activeCount={activeHeroes.length}
                toggling={toggling}
              />
            ))}
          </div>
        </section>
      )}

      {heroes.length === 0 && (
        <p className="py-8 text-center text-sm text-ink-muted">
          No mechas yet. Pick your first one above.
        </p>
      )}
    </div>
  );
}
