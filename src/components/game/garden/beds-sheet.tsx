"use client";

import Link from "next/link";
import { PROPERTIES } from "@/lib/hydroponics/config";
import { cropDisplayName } from "@/lib/hydroponics/display";
import type { HydroponicsGameState } from "@/lib/hydroponics/types";
import { formatWait, isRipe, msLeft } from "@/lib/garden/growth";
import { Act, Sheet } from "./sheet";

interface BedsSheetProps {
  state: HydroponicsGameState;
  now: number;
  onBed: (plotId: string) => void;
  onPickAll: (propertyId: string) => void;
  onClose: () => void;
}

/** Every bed as a real button, in order. The garden without the picture. */
export function BedsSheet({ state, now, onBed, onPickAll, onClose }: BedsSheetProps) {
  return (
    <Sheet title="All beds" onClose={onClose}>
      {state.properties.map((p) => {
        const ripe = p.plots.filter((plot) => isRipe(plot, now)).length;
        return (
          <div key={p.id} className="mb-5">
            <div className="mb-1.5 flex min-h-11 items-center justify-between gap-2">
              <h3 className="font-bold">{PROPERTIES.find((d) => d.id === p.id)?.name}</h3>
              {ripe > 1 && <Act onClick={() => onPickAll(p.id)}>Pick all {ripe}</Act>}
            </div>
            <ul className="grid grid-cols-2 gap-1.5">
              {p.plots.map((plot, i) => {
                const name = plot.cropId ? cropDisplayName(plot.cropId) : "Empty";
                const status = !plot.cropId ? "Plant a seed" : isRipe(plot, now) ? "Ready to pick" : `${formatWait(msLeft(plot, now))} left`;
                return (
                  <li key={plot.id}>
                    <button type="button" onClick={() => onBed(plot.id)} className={`min-h-14 w-full rounded-xl px-3 py-2 text-left text-sm transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e6b52] ${plot.cropId && isRipe(plot, now) ? "bg-[#f6d98f] hover:bg-[#f0cd75]" : "bg-[#f4e9cf] hover:bg-[#ecdfbd]"}`}>
                      <span className="block font-semibold">Bed {i + 1}: {name}</span>
                      <span className="text-xs text-[#4b665b]">{status}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
      <Link href="/station/hydroponics" className="flex min-h-11 items-center justify-center rounded-full border border-[#1e6b52]/40 px-4 text-sm font-semibold text-[#1e6b52] transition-colors hover:bg-[#f4e9cf] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e6b52]">Open the page without pictures</Link>
    </Sheet>
  );
}
