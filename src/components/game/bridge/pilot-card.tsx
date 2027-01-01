import Link from "next/link";
import { StarterCharacterPortrait } from "@/components/game/starter-character-portrait";
import { getStarterCharacter } from "@/lib/starter-characters";

/** Who you are, and the way to your character sheet. */
export function PilotCard({ callsign, characterSlug, level }: { callsign: string; characterSlug: string; level: number }) {
  return (
    <Link
      href="/house"
      className="ui-panel group flex items-center gap-4 p-3 transition-colors hover:border-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
    >
      <span
        aria-hidden="true"
        className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-control border border-edge bg-surface-sunken p-1"
      >
        <StarterCharacterPortrait slug={characterSlug} size="sm" />
      </span>
      <span className="min-w-0">
        <span className="block truncate text-base font-semibold text-ink">{callsign}</span>
        <span className="block truncate text-[13px] text-ink-muted">
          Level {level} {getStarterCharacter(characterSlug).title}
        </span>
        <span className="mt-1 block text-[13px] font-semibold text-accent underline underline-offset-4">Character sheet</span>
      </span>
    </Link>
  );
}
