"use client";

import Link from "next/link";
import { useState } from "react";
import { PilotAvatar } from "@/components/game/pilot/pilot-art";
import { countOf } from "@/components/game/sheet/amount";
import { ActionButton } from "@/components/ui/action-button";
import { Panel } from "@/components/ui/panel";
import type { OwnSyndicate, SyndicateMember } from "./types";

interface OwnSyndicatePanelProps {
  syndicate: OwnSyndicate;
  pilotId: string;
  busy: string | null;
  error: string | null;
  onLeave: () => void;
  onHandOver: (member: SyndicateMember) => void;
}

const roleName = (role: string) => (role === "leader" ? "Leader" : "Member");

export function OwnSyndicatePanel({ syndicate, pilotId, busy, error, onLeave, onHandOver }: OwnSyndicatePanelProps) {
  const { name, tag, description, members, leaderId } = syndicate;
  const others = leaderId === pilotId ? members.filter((member) => member.pilotId !== pilotId) : [];
  // The server lets a leader go only when nobody is left behind.
  const mustHandOver = others.length > 0;

  return (
    <Panel>
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <h2 className="text-[24px] font-semibold leading-tight text-ink [overflow-wrap:anywhere]">{name}</h2>
          <p className="mt-1 text-[16px] text-ink-muted">Tag {tag}, {countOf(members.length, "pilot")}</p>
        </div>
        <ActionButton variant="danger" onClick={onLeave} disabled={mustHandOver || busy === "transfer"} loading={busy === "leave"} loadingLabel="Leaving">Leave</ActionButton>
      </div>
      {description ? <p className="mt-3 max-w-[65ch] text-[16px] text-ink [overflow-wrap:anywhere]">{description}</p> : null}
      {mustHandOver ? <p className="mt-2 text-[14px] text-ink-muted">You lead it, so hand it over below before you leave.</p> : null}
      {error ? <p role="alert" className="mt-3 text-[16px] text-danger">{error}</p> : null}

      <ul aria-label="Members" className="mt-4 grid gap-x-6 gap-y-3 border-t border-edge pt-4 sm:grid-cols-2">
        {members.map((member) => (
          <li key={member.pilotId} className="flex min-w-0 items-center gap-3">
            <PilotAvatar slug={member.characterSlug} size={48} />
            <span className="min-w-0">
              <Link href={`/pilot/${member.userId}`} className="flex min-h-[28px] items-center text-[16px] font-semibold text-ink [overflow-wrap:anywhere] hover:underline">{member.callsign}</Link>
              <span className="block text-[14px] text-ink-muted">{roleName(member.role)}{member.pilotId === pilotId ? ", you" : ""}</span>
            </span>
          </li>
        ))}
      </ul>
      {mustHandOver ? <HandOver members={others} isBusy={busy === "transfer"} onHandOver={onHandOver} /> : null}
    </Panel>
  );
}

function HandOver({ members, isBusy, onHandOver }: { members: readonly SyndicateMember[]; isBusy: boolean; onHandOver: (member: SyndicateMember) => void }) {
  const [pickedId, setPickedId] = useState("");
  const picked = members.find((member) => member.pilotId === pickedId);
  return (
    <div className="mt-4 border-t border-edge pt-4">
      <label htmlFor="syndicate-successor" className="text-[16px] font-semibold text-ink">Hand over to another pilot</label>
      <div className="mt-2 flex flex-col gap-2 sm:flex-row">
        <select
          id="syndicate-successor"
          value={pickedId}
          onChange={(event) => setPickedId(event.target.value)}
          disabled={isBusy}
          className="min-h-[48px] min-w-0 flex-1 rounded-control border border-edge-strong bg-surface-sunken px-3 text-[16px] text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
        >
          <option value="">Choose a pilot</option>
          {members.map((member) => <option key={member.pilotId} value={member.pilotId}>{member.callsign}</option>)}
        </select>
        <ActionButton onClick={() => picked && onHandOver(picked)} disabled={!picked} loading={isBusy} loadingLabel="One moment">{picked ? "Make them the leader" : "Choose a pilot first"}</ActionButton>
      </div>
    </div>
  );
}
