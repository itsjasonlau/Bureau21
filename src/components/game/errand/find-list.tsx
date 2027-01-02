import type { ReactNode } from "react";
import { cx } from "@/components/ui/cx";
import { Panel } from "@/components/ui/panel";

export interface Find { key: string; name: string; pays: string; chance: string; /** Times it came up since the page opened. */ times: number }

interface FindListProps { title: string; note?: ReactNode; finds: readonly Find[]; /** The one that just came up. */ latest: string | null }

/** Everything that can turn up here, rarest first, with the ones found today counted. */
export function FindList({ title, note, finds, latest }: FindListProps) {
  return (
    <Panel>
      <h2 className="text-[18px] font-semibold text-ink">{title}</h2>
      {note ? <p className="mt-1 text-[14px] text-ink-muted">{note}</p> : null}
      <ul className="mt-2 divide-y divide-edge">
        {finds.map(({ key, name, pays, chance, times }) => (
          <li key={key} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 py-2.5">
            <div className="min-w-0">
              <p className={cx("text-[15px] font-semibold", key === latest ? "text-accent" : "text-ink")}>
                {name}
                {times > 0 ? <span className="ml-2 whitespace-nowrap text-[14px] font-normal text-accent">{times === 1 ? "once so far" : `${times} times so far`}</span> : null}
              </p>
              <p className="text-[14px] tabular-nums text-ink-muted">{pays}</p>
            </div>
            <p className="text-[18px] font-semibold tabular-nums text-ink"><span className="sr-only">Chance </span>{chance}</p>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
