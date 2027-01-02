"use client";

import { useEffect, useRef, useState } from "react";
import type { DecorKind, DecorLayer } from "./world/decor";
import type { GardenStage } from "./world/stage";

const KINDS: readonly { kind: DecorKind; name: string }[] = [
  { kind: "bench", name: "Bench" },
  { kind: "lantern", name: "Lantern" },
  { kind: "pond", name: "Pond" },
  { kind: "arch", name: "Vine arch" },
  { kind: "fan", name: "Windmill" },
  { kind: "stamp", name: "Statue of a stamp" },
];
const CHOICE = "min-h-11 shrink-0 rounded-full px-4 text-sm font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e6b52]";

/** A picture of an idea. It opens only with ?preview=decorate, saves nothing and calls nothing. */
export function DecorPreview({ stage }: { stage: GardenStage | null }) {
  const layer = useRef<DecorLayer | null>(null);
  const [kind, setKind] = useState<DecorKind>("bench");
  const [note, setNote] = useState("Pick one, then tap the grass.");

  useEffect(() => {
    if (!stage) return;
    let isCurrent = true;
    void import("./world/decor").then(({ DecorLayer: Layer }) => {
      if (isCurrent) layer.current = new Layer(stage.world, () => stage.wake());
    });
    return () => { isCurrent = false; layer.current?.dispose(); layer.current = null; };
  }, [stage]);

  const place = (x: number, y: number, width: number, height: number) => {
    const at = stage?.world.rig.groundAt((x / width) * 2 - 1, 1 - (y / height) * 2);
    if (!at || !layer.current) return;
    setNote(layer.current.place(kind, at) ? "Placed. Tap to add another." : "No room there. Try open grass.");
  };

  return (
    <>
      <div
        aria-hidden="true" className="absolute inset-0 z-[15] cursor-copy"
        onClick={(e) => { const box = e.currentTarget.getBoundingClientRect(); place(e.clientX - box.left, e.clientY - box.top, box.width, box.height); }}
      />
      <section aria-label="Decorating, an idea" className="absolute inset-x-2 bottom-3 z-20 mx-auto max-w-[680px] rounded-[22px] border-2 border-dashed border-[#b5473a] bg-[#fdf6e6] p-3 text-[#1f3b33]">
        <p className="px-1 text-sm"><strong className="text-[#9c3a30]">Idea only, not in the game.</strong> Nothing here is saved.</p>
        <div className="mt-2 flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Decorations">
          {KINDS.map((k) => (
            <button key={k.kind} type="button" aria-pressed={kind === k.kind} onClick={() => setKind(k.kind)} className={`${CHOICE} ${kind === k.kind ? "bg-[#1e6b52] text-white" : "bg-[#f4e9cf] hover:bg-[#ecdfbd]"}`}>{k.name}</button>
          ))}
        </div>
        <div className="mt-1 flex items-center justify-between gap-2 px-1">
          <p className="text-sm text-[#4b665b]" aria-live="polite">{note}</p>
          <button type="button" onClick={() => { layer.current?.clear(); setNote("Pick one, then tap the grass."); }} className={`${CHOICE} bg-[#efe3c8] hover:bg-[#e6d7b5]`}>Clear all</button>
        </div>
      </section>
    </>
  );
}
