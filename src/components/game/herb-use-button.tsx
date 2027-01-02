"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ActionButton } from "@/components/ui/action-button";
import { GAME_CONSTANTS } from "@/lib/constants";

interface Props {
  initialHerbs: number;
  initialLf: number;
  maxLf: number;
}

export function HerbUseButton({ initialHerbs, initialLf, maxLf }: Props) {
  const router = useRouter();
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
        setError(data.error ?? "That did not work. Try again.");
        return;
      }
      if (data.state) {
        setLf(data.state.lifeForce);
        setHerbs(data.state.herbs ?? 0);
      }
      setMsg(data.message ?? "You used a Blue Herb.");
      router.refresh();
    } catch {
      setError("Connection lost. Try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex items-start justify-between gap-4 pb-1">
      <div className="text-[14px] text-ink-muted">
        <p>
          You have <span className="font-semibold text-ink">{herbs}</span> Blue {herbs === 1 ? "Herb" : "Herbs"}. One restores up to {GAME_CONSTANTS.BLUE_HERB_REVIVE_LF} Life Force.{" "}
          {herbs === 0 ? (
            <>
              Find more on trips from the{" "}
              <Link href="/primaris/exploration-bay" className="font-semibold text-accent underline underline-offset-4">Exploration Bay</Link>.
            </>
          ) : null}
        </p>
        <p role="status" className={error ? "text-danger" : "text-success"}>{error ?? msg}</p>
      </div>
      {herbs > 0 ? (
        <ActionButton size="sm" className="flex-none" disabled={!canUse} loading={loading} onClick={() => void takeHerb()}>
          {lf >= maxLf ? "Full health" : "Use a herb"}
        </ActionButton>
      ) : null}
    </div>
  );
}
