import Link from "next/link";
import { HERO_MAX_ACTIVE, HERO_TEMPLATES } from "@/lib/hero-data";
import { actionButtonClass } from "@/components/ui/action-button";
import { Panel } from "@/components/ui/panel";
import { SectionHeader } from "@/components/ui/section-header";
import { MechaPortrait } from "./mecha-portrait";

interface ActiveCorpsProps {
  heroes: Array<{ id: string; heroSlug: string; level: number }>;
}

/** The pilot's active mechas, shown on the battle screen as portrait art. */
export function ActiveCorps({ heroes }: ActiveCorpsProps) {
  return (
    <Panel>
      <SectionHeader
        title="Mechas with you"
        description={`${heroes.length} of ${HERO_MAX_ACTIVE}`}
        action={
          <Link href="/heroes" className={actionButtonClass({ size: "sm" })}>
            Choose mechas
          </Link>
        }
      />
      {heroes.length === 0 ? <p className="mt-2 text-[14px] text-ink-muted">None yet. Mechas you bring fight next to you.</p> : null}
      {heroes.length > 0 ? (
      <ul className="mt-3 grid grid-cols-3 gap-2">
        {Array.from({ length: HERO_MAX_ACTIVE }, (_, i) => {
          const hero = heroes[i];
          const template = hero ? HERO_TEMPLATES.find((t) => t.slug === hero.heroSlug) : undefined;
          if (!hero || !template) {
            return (
              <li
                key={`empty-${i}`}
                className="flex min-h-[96px] flex-col items-center justify-center rounded-control border border-dashed border-edge text-[14px] text-ink-muted"
              >
                Empty
              </li>
            );
          }
          return (
            <li key={hero.id} className={`rarity-${template.rarity} flex flex-col items-center gap-1 text-center`}>
              <MechaPortrait slug={template.slug} rarity={template.rarity} alt="" size="md" className="w-full" />
              <p className="w-full text-[14px] font-semibold leading-tight rarity-text">{template.name}</p>
              <p className="text-[14px] text-ink-muted">Level {hero.level}</p>
            </li>
          );
        })}
      </ul>
      ) : null}
    </Panel>
  );
}
