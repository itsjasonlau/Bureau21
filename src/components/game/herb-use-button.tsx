"use client";

import { useState } from "react";
import Link from "next/link";
import { ActionButton } from "@/components/ui/action-button";
import { Panel } from "@/components/ui/panel";
import { SectionHeader } from "@/components/ui/section-header";
import { GAME_CONSTANTS } from "@/lib/constants";

interface Props {
  initialHerbs: number;
  initialLf: number;
  maxLf: number;
}

export function HerbUseButton({ initialHerbs, initialLf, maxLf }: Props) {
  const [herbs, setHerbs] = useState(initialHerbs);
  const [lf, setLf] = useState(initialLf);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const canUse = herbs > 0 && lf < maxLf;

  async function takeHerb() {
    setLoading(true);
    setMsg(null);
    setError(null);
    try {
      const res = await fetch("/api/game/action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "use_herb" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to use herb.");
        return;
      }
      if (data.state) {
        setLf(data.state.lifeForce);
        setHerbs(data.state.herbs ?? 0);
      }
      setMsg(data.message ?? "Blue Herb consumed.");
    } catch {
      setError("Connection error.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Panel>
      <SectionHeader title="Blue Herbs" className="mb-2" />
      <div className="flex items-center justify-between gap-4">
        <p className="text-[14px] text-ink-muted">
          You have <span className="font-semibold text-ink">{herbs}</span>. One restores up to {GAME_CONSTANTS.BLUE_HERB_REVIVE_LF} Life Force.
        </p>
        <ActionButton size="sm" variant="primary" className="flex-none" disabled={!canUse} loading={loading} onClick={() => void takeHerb()}>
          {herbs === 0 ? "None left" : lf >= maxLf ? "Life Force is full" : "Use a herb"}
        </ActionButton>
      </div>
      <p role="status" className={`text-[13px] ${error ? "text-danger" : "text-success"}`}>{error ?? msg}</p>
      <p className="mt-2 text-[13px] text-ink-muted">
        Trips from the{" "}
        <Link href="/primaris/exploration-bay" className="font-semibold text-accent underline underline-offset-4">Exploration Bay</Link>{" "}
        sometimes bring some back.
      </p>
    </Panel>
  );
}
