"use client";

import { PROPERTIES } from "@/lib/hydroponics/config";
import type { HydroponicsGameState } from "@/lib/hydroponics/types";
import type { GuideStep } from "@/lib/garden/guide";
import type { DomeSpot } from "@/lib/garden/layout";
import type { Panel } from "./garden-sheets";
import type { LabelNodes } from "./labels";
import { money } from "./sheet";

interface WorldLabelsProps {
  state: HydroponicsGameState;
  guide: GuideStep | null;
  next: DomeSpot | null;
  nextCost: number;
  nodes: LabelNodes;
  onOpen: (panel: Panel) => void;
  onFindPilot: () => void;
  onFirstBed: () => void;
}

const HOME: readonly { key: string; text: string; panel: Panel }[] = [
  { key: "market:p1", text: "Sell", panel: { kind: "market" } },
  { key: "store:p1", text: "Store", panel: { kind: "market" } },
  { key: "crew:p1", text: "Robots", panel: { kind: "crew" } },
  { key: "lab:p1", text: "Lab", panel: { kind: "lab" } },
  { key: "notebook:p1", text: "Notebook", panel: { kind: "notebook" } },
];
const LABEL = "garden-label pointer-events-auto absolute left-0 top-0 min-h-8 before:absolute before:inset-x-0 before:-inset-y-1.5 before:content-[''] whitespace-nowrap rounded-full bg-[#0d2f33]/70 px-3 py-1 text-[13px] font-semibold text-[#f6f1e2] transition-colors hover:bg-[#1e6b52] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#ffd27a]";

/** Real buttons that sit over the things they open, so keyboards reach everything a finger can. */
export function WorldLabels({ state, guide, next, nextCost, nodes, onOpen, onFindPilot, onFirstBed }: WorldLabelsProps) {
  const keep = (key: string) => (node: HTMLElement | null) => {
    if (node) nodes.set(key, node); else nodes.delete(key);
  };
  // A new player sees only the beds, then the shuttle, then the rest.
  if (guide === "watch") return null;
  if (guide === "plant" || guide === "pick") {
    // The bed itself is in the picture. This is the same tap for keyboards and screen readers.
    return <button type="button" onClick={onFirstBed} className={`sr-only focus-visible:not-sr-only focus-visible:!absolute focus-visible:bottom-24 focus-visible:left-1/2 focus-visible:z-20 focus-visible:min-h-11 focus-visible:-translate-x-1/2 focus-visible:rounded-full focus-visible:bg-[#ffd27a] focus-visible:px-5 focus-visible:font-bold focus-visible:text-[#3a2a06]`}>{guide === "plant" ? "Plant the glowing bed" : "Pick the ripe plant"}</button>;
  }
  const home = guide === "sell" ? HOME.slice(0, 1) : HOME;
  const name = PROPERTIES.find((p) => p.id === next?.propertyId)?.name;
  return (
    <div className="pointer-events-none absolute inset-0 z-[5] overflow-hidden">
      {home.map(({ key, text, panel }) => (
        <button key={key} ref={keep(key)} type="button" style={{ visibility: "hidden" }} onClick={() => onOpen(panel)} className={`${LABEL} ${guide === "sell" ? "garden-beckon !bg-[#ffd27a] !text-[#3a2a06]" : ""}`}>{text}</button>
      ))}
      {guide === null && state.properties.map((p) => (
        <button key={p.id} ref={keep(`tools:${p.id}`)} type="button" style={{ visibility: "hidden" }} onClick={() => onOpen({ kind: "tools", propertyId: p.id })} className={LABEL}>
          Upgrades<span className="sr-only"> for {PROPERTIES.find((d) => d.id === p.id)?.name}</span>
        </button>
      ))}
      {guide === null && next && (
        <button ref={keep("next")} type="button" style={{ visibility: "hidden" }} onClick={() => onOpen({ kind: "next" })} className="garden-label pointer-events-auto absolute left-0 top-0 rounded-2xl border border-[#8fe3ff]/60 bg-[#08222e]/85 px-3.5 py-2 text-center text-[#d8f6ff] transition-colors hover:bg-[#10394a] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#ffd27a]">
          <span className="block whitespace-nowrap text-sm font-bold">{name}</span>
          <span className="block text-xs">{money(nextCost)} credits</span>
        </button>
      )}
      {guide === null && (
        <button ref={keep("pilot")} type="button" style={{ visibility: "hidden" }} onClick={onFindPilot} aria-label="Go to your pilot" className="garden-label pointer-events-auto absolute left-0 top-0 grid h-11 w-11 place-items-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#ffd27a]">
          <span className="relative rounded-full bg-[#7dfff0] px-2.5 py-0.5 text-[13px] font-bold text-[#08323a] after:absolute after:left-1/2 after:top-full after:-translate-x-1/2 after:-translate-y-px after:border-x-[6px] after:border-t-[7px] after:border-x-transparent after:border-t-[#7dfff0] after:content-['']">You</span>
        </button>
      )}
      {guide === null && <button ref={keep("yard")} type="button" style={{ visibility: "hidden" }} onClick={() => onOpen({ kind: "yard" })} className={LABEL}>Shipyard</button>}
    </div>
  );
}
