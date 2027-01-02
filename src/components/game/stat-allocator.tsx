"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ActionButton } from "@/components/ui/action-button";
import { Panel } from "@/components/ui/panel";
import { SectionHeader } from "@/components/ui/section-header";

interface Props {
  unspentPoints: number;
  level: number;
  hpPerPoint: number;
  confidenceCap: number;
}

const STEPS = [1, 5];

const pointsText = (count: number) => `${count} ${count === 1 ? "point" : "points"}`;

/** Level-up points waiting to be spent. Gone once they are. */
export function StatAllocator({ unspentPoints, hpPerPoint, confidenceCap }: Props) {
  const router = useRouter();
  const [remaining, setRemaining] = useState(unspentPoints);
  const [loading, setLoading] = useState<string | null>(null);
  const [message, setMessage] = useState<{ text: string; isError: boolean } | null>(null);

  if (remaining <= 0) return null;

  const stats = [
    { key: "hp", label: "Life Force", effect: `+${hpPerPoint} each` },
    { key: "strength", label: "Strength", effect: "+1 each" },
    { key: "speed", label: "Speed", effect: "+1 each" },
    { key: "endurance", label: "Endurance", effect: "+1 each" },
    { key: "confidence", label: "Confidence", effect: `+1 each, up to ${confidenceCap}` },
  ];

  async function allocate(stat: string, points: number) {
    if (loading) return;
    setLoading(`${stat}-${points}`);
    setMessage(null);
    try {
      const res = await fetch("/api/game/allocate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stat, points }),
      });
      const data = await res.json();
      if (!res.ok) return setMessage({ text: data.error ?? "That did not work. Try again.", isError: true });
      setRemaining(data.remaining);
      setMessage({ text: `Added: ${data.gain}`, isError: false });
      router.refresh();
    } catch {
      setMessage({ text: "Connection lost. Try again.", isError: true });
    } finally {
      setLoading(null);
    }
  }

  return (
    <Panel variant="accent" padding="lg">
      <SectionHeader title={`${pointsText(remaining)} to spend`} className="mb-3" />
      <ul className="grid gap-x-8 sm:grid-cols-2">
        {stats.map(({ key, label, effect }) => (
          <li key={key} className="flex items-center justify-between gap-3 border-t border-edge py-2">
            <span className="min-w-0">
              <span className="block text-[15px] font-semibold text-ink">{label}</span>
              <span className="block text-[14px] text-ink-muted">{effect}</span>
            </span>
            <span className="flex flex-none gap-2">
              {STEPS.filter((n) => n <= remaining).map((n) => (
                <ActionButton
                  key={n}
                  size="sm"
                  loading={loading === `${key}-${n}`}
                  disabled={loading !== null && loading !== `${key}-${n}`}
                  aria-label={`Put ${pointsText(n)} into ${label}`}
                  onClick={() => void allocate(key, n)}
                >
                  +{n}
                </ActionButton>
              ))}
            </span>
          </li>
        ))}
      </ul>
      <p role="status" className={`text-[14px] ${message?.isError ? "text-danger" : "text-success"}`}>{message?.text}</p>
    </Panel>
  );
}
