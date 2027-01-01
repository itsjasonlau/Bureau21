"use client";

import { useState } from "react";
import { BlockButton } from "@/components/game/player-block";
import { ReportButton } from "@/components/game/report-button";
import { Panel } from "@/components/ui/panel";

interface Props {
  userId: string;
  callsign: string;
  initialBlocked: boolean;
}

export function ProfileSafety({ userId, callsign, initialBlocked }: Props) {
  const [blocked, setBlocked] = useState(initialBlocked);

  return (
    <Panel padding="sm" aria-label="Safety">
      <p className="text-[12px] text-ink-muted">
        {blocked
          ? "You have blocked this pilot. You do not see their messages and they cannot reach you by quick post. They are not told."
          : "Block this pilot to hide their messages and stop their quick posts. They are not told."}
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <BlockButton userId={userId} name={callsign} blocked={blocked} onChange={setBlocked} />
        <ReportButton contentType="profile" contentId={userId} name={callsign} />
      </div>
    </Panel>
  );
}
