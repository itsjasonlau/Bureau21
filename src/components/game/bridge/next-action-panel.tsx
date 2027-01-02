"use client";

import Image from "next/image";
import Link from "next/link";
import { TimeLeft } from "@/components/game/bridge/clock";
import { AlarmMark } from "@/components/game/fleet/holding-mark";
import { ActionButton, actionButtonClass } from "@/components/ui/action-button";
import type { FleetArt } from "@/lib/bridge/art";
import type { NextAction } from "@/lib/bridge/next-action";

const PANEL_SIZES = "(min-width: 1024px) 900px, 100vw";

function Station() {
  return (
    <Image
      src="/game/station-header.webp"
      alt=""
      fill
      sizes={PANEL_SIZES}
      loading="eager"
      fetchPriority="high"
      className="ui-art-drift object-cover object-[72%_50%]"
      style={{ opacity: "var(--t-art-dim)" }}
    />
  );
}

/** The station, or the place or ship the move is about. */
function PanelArt({ art }: { art?: FleetArt }) {
  if (!art) return <Station />;
  if (art.fit === "scene") {
    return (
      <Image src={art.src} alt="" fill sizes={PANEL_SIZES} loading="lazy" className="object-cover object-[75%_45%] opacity-[var(--t-art-dim)] md:opacity-[calc(var(--t-art-dim)_+_0.2)]" />
    );
  }
  return (
    <>
      <Station />
      <Image
        src={art.src}
        alt=""
        width={1024}
        height={640}
        sizes="(min-width: 1280px) 240px, 150px"
        loading="lazy"
        className="absolute right-0 top-0 hidden h-auto w-[118px] min-[360px]:block md:right-10 md:top-2 md:w-[150px] xl:right-[215px] xl:top-1/2 xl:w-[240px] xl:-translate-y-1/2"
      />
    </>
  );
}

interface NextActionPanelProps {
  next: NextAction;
  busy: boolean;
  onClaim: (contractId: string) => void;
  children?: React.ReactNode;
}

const BUTTON_SIZE = "w-full shrink-0 md:w-auto md:min-w-[190px]";

/** The one thing to do next, over the station or the thing it is about. */
export function NextActionPanel({ next, busy, onClaim, children }: NextActionPanelProps) {
  const { claimId, title, detail, action, clock, isUrgent, isWaiting, art } = next;
  return (
    <section
      aria-labelledby="next-action-title"
      className={`ui-panel isolate overflow-hidden ${isUrgent ? "ui-panel--danger" : "ui-panel--accent"}`}
    >
      <div className="relative">
        <div aria-hidden="true" className="absolute inset-0 -z-20 overflow-hidden">
          <PanelArt key={art?.src ?? "station"} art={art} />
        </div>
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-r from-backdrop via-backdrop/80 to-backdrop/20" />
        <div className="flex flex-col gap-5 p-4 sm:p-6 md:flex-row md:items-end md:justify-between md:gap-8">
          <div className="min-w-0">
            <p className={`flex items-center gap-2 text-[14px] font-semibold ${isUrgent ? "text-danger" : "text-accent"}`}>
              {isUrgent ? <AlarmMark className="h-4 w-4 shrink-0" /> : null}
              {isUrgent ? "Act now" : isWaiting ? "Up next" : "Do this next"}
            </p>
            <h2 id="next-action-title" className="mt-1.5 max-w-[24ch] text-balance font-display text-xl leading-tight text-ink sm:text-[28px]">
              {title}
            </h2>
            <p className="mt-2.5 max-w-[56ch] text-[15px] leading-relaxed text-ink-muted">{detail}</p>
            {clock ? (
              <p className="mt-2.5 text-sm text-ink">
                <TimeLeft {...clock} className={`text-base font-semibold ${isUrgent ? "text-danger" : "text-ink"}`} />
              </p>
            ) : null}
          </div>
          {claimId ? (
            <ActionButton variant="primary" className={BUTTON_SIZE} disabled={busy} onClick={() => onClaim(claimId)}>
              {action.label}
            </ActionButton>
          ) : (
            <Link href={action.href} className={actionButtonClass({ variant: isWaiting ? "secondary" : "primary", className: BUTTON_SIZE })}>
              {action.label}
            </Link>
          )}
        </div>
      </div>
      {children}
    </section>
  );
}
