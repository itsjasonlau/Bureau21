import Link from "next/link";
import { PilotAvatar } from "@/components/game/pilot/pilot-art";
import { actionButtonClass } from "@/components/ui/action-button";
import { SEASON } from "@/lib/fleet/config";
import type { StandingBoard, StandingKey, StandingRow } from "@/lib/fleet/types";
import { formatNumber, formatTons } from "@/lib/fleet-view/format";

const MINIMUM = `Only attacks of at least ${formatTons(SEASON.MIN_ATTACK_TONS)} count.`;

interface BoardText {
  title: string;
  /** How a pilot scores here. */
  rule: string;
  /** What to do about an empty board. */
  opening: string;
  format: (value: number) => string;
}

export const BOARDS: Record<StandingKey, BoardText> = {
  landDays: {
    title: "Days of land held",
    rule: "Every day you hold a place counts. Two places held for a day count as two.",
    opening: "Take a place on the map and your days start to count.",
    format: (value) => `${value.toLocaleString("en-US", { minimumFractionDigits: 1 })} days`,
  },
  tonsDestroyed: {
    title: "Tons destroyed",
    rule: `Enemy tons destroyed in battles over land against other pilots. Each opponent counts once a day, for your best battle against them. ${MINIMUM}`,
    opening: "Fight another pilot over land, attacking or defending, and the tons you destroy count.",
    format: formatTons,
  },
  defencesWon: {
    title: "Defences won",
    rule: `Battles won while defending your land. Each opponent counts once a day, and all pirates count as one opponent. ${MINIMUM}`,
    opening: "Hold a place, guard it well and win when someone comes for it.",
    format: (value) => `${formatNumber(value)} won`,
  },
};

function Row({ row, format }: { row: StandingRow; format: BoardText["format"] }) {
  const isLeader = row.place === 1;
  return (
    <li
      className={`grid grid-cols-[1.75rem_minmax(0,1fr)_auto] items-center gap-x-2 border-b border-edge px-2 sm:grid-cols-[4.5rem_minmax(0,1fr)_auto] sm:px-4 ${
        row.isYou ? "bg-accent/10" : ""
      } ${isLeader ? "min-h-[64px]" : "min-h-[48px]"}`}
    >
      <span className={`tabular-nums ${isLeader ? "font-display text-3xl text-accent" : "text-base font-semibold text-ink-muted"}`}>
        <span className="sr-only">Place </span>
        {row.place}
      </span>
      <span className="flex min-w-0 items-center gap-2">
        <PilotAvatar slug={row.characterSlug} size={isLeader ? 52 : 40} className="max-sm:!h-9 max-sm:!w-9" />
        <Link
          href={`/pilot/${row.userId}`}
          className={`inline-flex min-h-[44px] min-w-0 items-center font-semibold text-ink underline decoration-edge-strong underline-offset-4 hover:text-accent hover:decoration-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent ${
            isLeader ? "text-lg" : "text-sm"
          }`}
        >
          <span className="truncate">{row.callsign}</span>
        </Link>
        {row.isYou ? <span className="shrink-0 text-[12px] font-semibold text-accent">You</span> : null}
      </span>
      <span className={`whitespace-nowrap font-semibold tabular-nums text-ink ${isLeader ? "text-lg" : "text-sm"}`}>{format(row.value)}</span>
    </li>
  );
}

function OpenBoard({ opening }: { opening: string }) {
  return (
    <div className="border-y border-dashed border-edge-strong px-4 py-8 sm:px-6">
      <p className="font-display text-xl leading-snug text-ink sm:text-2xl">First place is open</p>
      <p className="mt-2 max-w-[52ch] text-sm leading-relaxed text-ink-muted">Nobody has scored here yet. {opening}</p>
      <Link href="/war" className={actionButtonClass({ variant: "primary", className: "mt-5" })}>
        Go to the sector map
      </Link>
    </div>
  );
}

/** One board: how it is scored, the leaders, and the player's own line when they are further down. */
export function StandingsBoard({ kind, board }: { kind: StandingKey; board: StandingBoard }) {
  const { title, rule, opening, format } = BOARDS[kind];
  const isBelow = board.you.place !== null && !board.top.some((row) => row.isYou);
  return (
    <section aria-labelledby="board-title">
      <h2 id="board-title" className="px-1 font-display text-lg uppercase tracking-[0.04em]">
        {title}
      </h2>
      <p className="mb-4 mt-1 max-w-[75ch] px-1 text-[13px] leading-relaxed text-ink-muted">{rule}</p>
      {board.top.length === 0 ? (
        <OpenBoard opening={opening} />
      ) : (
        <ol className="border-t border-edge">
          {board.top.map((row) => (
            <Row key={row.userId} row={row} format={format} />
          ))}
        </ol>
      )}
      {isBelow ? (
        <p className="mt-3 flex min-h-[48px] items-center justify-between gap-3 bg-accent/10 px-2 text-sm font-semibold tabular-nums text-ink sm:px-4">
          <span>You are in place {board.you.place}</span>
          <span>{format(board.you.value)}</span>
        </p>
      ) : null}
    </section>
  );
}
