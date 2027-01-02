"use client";

import type { HydroponicsAction } from "@/lib/hydroponics/server-actions";
import type { GardenView } from "@/lib/garden/predict";
import { BedsSheet } from "./beds-sheet";
import { CrewSheet } from "./crew-sheet";
import { NextDomeSheet, ToolsSheet, YardSheet } from "./dome-sheets";
import { LabSheet } from "./lab-sheet";
import { MarketSheet } from "./market-sheet";
import { NotebookSheet } from "./notebook-sheet";

export type Panel =
  | { kind: "market" | "crew" | "lab" | "notebook" | "next" | "yard" | "beds" }
  | { kind: "tools"; propertyId: string };

interface GardenSheetsProps {
  panel: Panel | null;
  view: GardenView;
  now: number;
  pictures: Readonly<Record<string, string>>;
  next: string | null;
  act: (action: HydroponicsAction) => void;
  onBed: (plotId: string) => void;
  onClose: () => void;
}

export function GardenSheets({ panel, view, now, pictures, next, act, onBed, onClose }: GardenSheetsProps) {
  switch (panel?.kind) {
    case "market": return <MarketSheet view={view} pictures={pictures} act={act} onClose={onClose} />;
    case "crew": return <CrewSheet view={view} act={act} onClose={onClose} />;
    case "lab": return <LabSheet view={view} act={act} onClose={onClose} />;
    case "notebook": return <NotebookSheet state={view.state} now={now} onClose={onClose} />;
    case "yard": return <YardSheet onClose={onClose} />;
    case "beds": return <BedsSheet state={view.state} now={now} onBed={onBed} onPickAll={(propertyId) => act({ action: "harvestAll", propertyId })} onClose={onClose} />;
    case "next": return next ? <NextDomeSheet view={view} propertyId={next} pictures={pictures} act={act} onClose={onClose} /> : null;
    case "tools": return <ToolsSheet view={view} propertyId={panel.propertyId} act={act} onClose={onClose} />;
    default: return null;
  }
}
