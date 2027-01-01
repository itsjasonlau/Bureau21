import Link from "next/link";
import { PilotAvatar } from "@/components/game/pilot/pilot-art";

export interface ChatLine {
  id: string;
  body: string;
  author: { id: string; name: string | null; pilotState: { characterSlug: string } | null };
}

/** The last few chat lines, oldest first. */
export function TownHall({ lines }: { lines: readonly ChatLine[] }) {
  return (
    <section aria-labelledby="town-hall-title" className="ui-panel overflow-hidden">
      <div className="flex min-h-[52px] items-center justify-between gap-3 px-4">
        <h2 id="town-hall-title" className="font-display text-sm uppercase tracking-[0.06em] text-ink">
          Town Hall
        </h2>
        <Link
          href="/chat"
          className="inline-flex min-h-[44px] items-center text-[13px] font-semibold text-accent underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
        >
          Open chat
        </Link>
      </div>
      {lines.length === 0 ? (
        <p className="border-t border-edge px-4 py-3 text-[13px] text-ink-muted">No messages yet. Be the first to speak.</p>
      ) : (
        <ul className="divide-y divide-edge border-t border-edge">
          {lines.map((line) => (
            <li key={line.id} className="flex gap-3 px-4 pb-3">
              <PilotAvatar slug={line.author.pilotState?.characterSlug} className="mt-3" />
              <div className="min-w-0 flex-1">
              <Link
                href={`/pilot/${line.author.id}`}
                className="inline-flex min-h-[44px] max-w-full items-center text-[13px] font-semibold text-accent hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
              >
                <span className="truncate">{line.author.name ?? "Unknown pilot"}</span>
              </Link>
              <p className="-mt-2 line-clamp-2 break-words text-[13px] leading-snug text-ink-muted">{line.body}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
