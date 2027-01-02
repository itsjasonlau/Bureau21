"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { formatStat } from "@/components/format";
import { count, postErrand } from "@/components/game/errand/post";
import { Lines } from "@/components/game/errand/receipt";
import { useArrival } from "@/components/game/errand/use-arrival";
import { ItemPicture } from "@/components/game/gear/item-picture";
import { PilotAvatar } from "@/components/game/pilot/pilot-art";
import { ActionButton, actionButtonClass } from "@/components/ui/action-button";
import { Panel } from "@/components/ui/panel";
import { Paper, Stamp } from "@/components/ui/paper";

interface Intel {
  callsign: string; level: number; characterSlug: string;
  strength: number; speed: number; endurance: number;
  confidence: number; panic: number; atkSplit: number;
  kills: number; bounty: number; lifeForce: number;
  sector: string; totalBattles: number;
  equipment: { name: string; type: string; tier: number; tierLabel: string }[];
  syndicate: { name: string; tag: string } | null;
}

interface Props { credits: number }

const COST = 150;
const CALLSIGN_MAX = 50;

export function InfoBrokerClient({ credits: firstCredits }: Props) {
  const [credits, setCredits] = useState(firstCredits);
  const [callsign, setCallsign] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [intel, setIntel] = useState<Intel | null>(null);
  const fileRef = useArrival(intel);

  const name = callsign.trim();
  const isShort = credits < COST;

  async function buy(event: FormEvent) {
    event.preventDefault();
    if (isBusy || isShort || !name) return;
    setIsBusy(true);
    setError(null);
    setIntel(null);
    const reply = await postErrand<{ intel: Intel; credits: number }>("/api/game/info-broker", { targetCallsign: name });
    setIsBusy(false);
    if (!reply.ok) {
      setError(reply.error);
      return;
    }
    setIntel(reply.data.intel);
    setCredits(reply.data.credits);
  }

  const hint = isShort
    ? `One file costs ${COST} credits. You need ${count(COST - credits)} more.`
    : name ? "You only pay if the broker finds them." : "Type the whole callsign to buy the file.";

  return (
    <div className="space-y-4">
      <Panel>
        <form onSubmit={buy}>
          <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
            <label htmlFor="callsign" className="text-[18px] font-semibold text-ink">Who do you want to know about?</label>
            <p className="text-[14px] text-ink-muted">You have <span className="font-semibold tabular-nums text-ink">{count(credits)} credits</span></p>
          </div>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <input
              id="callsign"
              type="text"
              autoComplete="off"
              maxLength={CALLSIGN_MAX}
              placeholder="Pilot callsign"
              value={callsign}
              onChange={(event) => setCallsign(event.target.value)}
              aria-describedby="callsign-hint"
              className="h-12 w-full min-w-0 rounded-control border border-edge-strong bg-surface-sunken px-3 text-[16px] text-ink placeholder:text-ink-faint focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
            />
            <ActionButton type="submit" variant="primary" className="!min-h-[48px] shrink-0" disabled={isShort || !name} loading={isBusy} loadingLabel="Asking around">Buy the file for {COST} credits</ActionButton>
          </div>
          <p id="callsign-hint" className="mt-2 text-[14px] text-ink-muted">{hint}</p>
          {error ? <p role="alert" className="mt-2 text-[14px] text-danger">{error}</p> : null}
        </form>
      </Panel>
      <div ref={fileRef} role="status" tabIndex={-1} className="scroll-mt-20 outline-none">{intel ? <PilotFile intel={intel} /> : null}</div>
      {intel ? null : <WhereToLook />}
    </div>
  );
}

function WhereToLook() {
  return (
    <Panel className="grid gap-5 sm:grid-cols-2">
      <div>
        <h2 className="text-[18px] font-semibold text-ink">What is in a file</h2>
        <p className="mt-1 text-[14px] leading-relaxed text-ink-muted">All their stats, the gear they are wearing, how they split attack and defence, their fights and their syndicate.</p>
      </div>
      <div>
        <h2 className="text-[18px] font-semibold text-ink">No name in mind?</h2>
        <div className="mt-2 flex flex-wrap gap-2">
          <Link href="/battle/scanner" className={actionButtonClass()}>Search the Scanner</Link>
          <Link href="/primaris/lounge" className={actionButtonClass()}>See who is around</Link>
        </div>
      </div>
    </Panel>
  );
}

function PilotFile({ intel }: { intel: Intel }) {
  return (
    <Paper form="Form 88" subject="Pilot file">
      <div className="flex items-start gap-4">
        <PilotAvatar slug={intel.characterSlug} size={88} />
        <div className="min-w-0 flex-1">
          <h2 className="text-[24px] font-semibold leading-tight [overflow-wrap:anywhere]">{intel.callsign}</h2>
          <p className="mt-1 text-[14px]">Level {intel.level}, in {intel.sector}</p>
          <p className="text-[14px]">{intel.syndicate ? `[${intel.syndicate.tag}] ${intel.syndicate.name}` : "No syndicate"}</p>
        </div>
        <span className="hidden shrink-0 pt-1 sm:block"><Stamp isGood>Paid</Stamp></span>
      </div>
      <div className="mt-5 grid gap-x-8 sm:grid-cols-2">
        <Lines
          rows={[
            { label: "Strength", value: formatStat(intel.strength) },
            { label: "Speed", value: formatStat(intel.speed) },
            { label: "Endurance", value: formatStat(intel.endurance) },
            { label: "Confidence", value: formatStat(intel.confidence) },
            { label: "Panic", value: formatStat(intel.panic) },
          ]}
        />
        <Lines
          className="border-t-0 sm:border-t"
          rows={[
            { label: "Life Force", value: count(intel.lifeForce) },
            { label: "Attack and defence", value: `${intel.atkSplit}% and ${100 - intel.atkSplit}%` },
            { label: "Fights", value: count(intel.totalBattles) },
            { label: "Kills", value: count(intel.kills) },
            { label: "Bounty", value: count(intel.bounty) },
          ]}
        />
      </div>
      <h3 className="mt-5 text-[16px] font-semibold">Wearing</h3>
      {intel.equipment.length === 0 ? <p className="mt-1 text-[14px]">Nothing at all.</p> : (
        <ul className="mt-2 grid gap-3 sm:grid-cols-2">
          {intel.equipment.map(({ name, type, tier, tierLabel }, i) => (
            <li key={`${name}-${i}`} className="flex items-center gap-3">
              <ItemPicture name={name} type={type} tier={tier} size={48} />
              <div className="min-w-0">
                <p className="text-[15px] font-semibold [overflow-wrap:anywhere]">{name}</p>
                <p className="text-[14px] text-[rgb(var(--t-paper-faint))]">{tierLabel} {type}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
      <Link href="/battle/scanner" className={actionButtonClass({ variant: "primary", className: "mt-5" })}>Find them on the Scanner</Link>
    </Paper>
  );
}
