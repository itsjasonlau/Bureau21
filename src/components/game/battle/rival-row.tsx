import Link from "next/link";
import { PilotAvatar } from "@/components/game/pilot/pilot-art";
import { ActionButton } from "@/components/ui/action-button";
import type { ArenaMatch } from "@/lib/arena-search";

interface RivalRowProps {
  match: ArenaMatch;
  /** The game would not start this fight just now. */
  isRefused: boolean;
  isBusy: boolean;
  onFight: () => void;
}

export function RivalRow({ match, isRefused, isBusy, onFight }: RivalRowProps) {
  return (
    <li className="flex items-center gap-3 py-3">
      <PilotAvatar slug={match.characterSlug} size={52} decorative />
      <div className="min-w-0 flex-1">
        <Link href={`/pilot/${match.userId}`} className="block truncate text-[16px] font-semibold underline-offset-4 hover:underline">{match.callsign}</Link>
        <p className="text-[14px] text-[rgb(var(--t-paper-faint))]">Level {match.level}</p>
      </div>
      <ActionButton variant="primary" disabled={isBusy || isRefused} onClick={onFight} aria-label={isRefused ? `${match.callsign} cannot fight now` : `Fight ${match.callsign}`}>
        {isRefused ? "Not now" : "Fight"}
      </ActionButton>
    </li>
  );
}
