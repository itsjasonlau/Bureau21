"use client";

import { ConfirmDialog } from "@/components/game/fleet/fleet-dialog";
import { PilotPicker } from "@/components/game/pilot/pilot-picker";
import { getStarterCharacter } from "@/lib/starter-characters";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

const CHANGE_COST = 100;

type Gender = "male" | "female" | "non-binary" | "unspecified";

type AppearanceSelectorProps = {
  currentSlug: string;
  initialCredits: number;
  initialSelections: number;
  initialCallsign?: string;
  setupMode?: boolean;
  /** Ask for the pilot name during setup. Off when it was already chosen at sign-up. */
  askCallsign?: boolean;
};

export function AppearanceSelector({
  currentSlug,
  initialCredits,
  initialSelections,
  initialCallsign = "",
  setupMode = false,
  askCallsign = false,
}: AppearanceSelectorProps) {
  const router = useRouter();
  const [selectedSlug, setSelectedSlug] = useState(getStarterCharacter(currentSlug).slug);
  const [credits, setCredits] = useState(initialCredits);
  const [selections, setSelections] = useState(initialSelections);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [callsign, setCallsign] = useState(initialCallsign);
  const [confirming, setConfirming] = useState(false);
  const [gender, setGender] = useState<Gender>("unspecified");

  const currentCost = useMemo(() => (selections === 0 ? 0 : CHANGE_COST), [selections]);
  const canAfford = credits >= currentCost;
  const hasChanged = selectedSlug !== currentSlug;

  async function saveAppearance() {
    setError(null);
    setNotice(null);

    if (askCallsign && callsign.trim().length < 2) {
      setError("Pilot name must be at least 2 characters.");
      return;
    }

    setLoading(true);
    try {
      const payload: Record<string, string> = { characterSlug: selectedSlug };
      if (setupMode) {
        if (askCallsign) payload.callsign = callsign.trim();
        payload.gender = gender;
      }

      const res = await fetch("/api/game/appearance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await res.json().catch(() => null)) as
        | {
            error?: string;
            credits: number;
            characterSlug: string;
            appearanceSelections: number;
            spentCredits: number;
          }
        | null;

      if (!res.ok || !data) {
        setError(data?.error ?? "Failed to update appearance.");
        return;
      }

      setConfirming(false);
      setCredits(data.credits);
      setSelections(data.appearanceSelections);
      setNotice(
        data.spentCredits > 0
          ? `Appearance updated. ${data.spentCredits} credits spent.`
          : "Appearance locked in for free."
      );

      if (setupMode) {
        router.push("/lobby");
        router.refresh();
        return;
      }

      router.refresh();
    } catch {
      setError("Network error while updating appearance.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-4">
      <PilotPicker
        label="Alien model"
        selectedSlug={selectedSlug}
        currentSlug={setupMode ? undefined : currentSlug}
        onSelect={setSelectedSlug}
        eager={setupMode}
      />

      {/* ── Pilot Identity (setup mode only) ── */}
      {setupMode && (
        <div className="grid gap-4 sm:grid-cols-2 rounded-panel border border-edge bg-surface-raised p-4">
          {askCallsign ? (
            <label className="block">
              <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-ink-muted">Pilot Name</span>
              <input
                type="text"
                value={callsign}
                onChange={(e) => setCallsign(e.target.value)}
                placeholder="Make up a pilot name"
                aria-describedby="callsign-hint"
                maxLength={24}
                className="mt-1.5 w-full rounded-lg border border-edge-strong bg-surface-sunken px-4 py-3 text-base sm:text-sm text-ink outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/70 transition placeholder:text-ink-faint focus:border-cyan-500 focus:shadow-[0_0_12px_rgba(34,211,238,0.1)]"
              />
              <p id="callsign-hint" className="mt-1 text-[12px] text-ink-muted">
                Every player can see this. Do not use your real name.
              </p>
              <p className="mt-1 text-[10px] text-ink-muted">{callsign.length}/24 characters</p>
            </label>
          ) : (
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-ink-muted">Pilot Name</p>
              <p className="mt-1.5 break-words text-lg font-semibold text-ink">{initialCallsign}</p>
              <p className="mt-1 text-[11px] text-ink-muted">You can change it later in Settings.</p>
            </div>
          )}

          <fieldset>
            <legend className="text-[10px] font-semibold uppercase tracking-[0.2em] text-ink-muted">Gender</legend>
            <div className="mt-1.5 grid grid-cols-2 gap-2">
              {(["male", "female", "non-binary", "unspecified"] as Gender[]).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGender(g)}
                  className={`rounded-lg border min-h-[44px] px-3 py-2.5 text-[13px] capitalize transition ${
                    gender === g
                      ? "border-accent bg-accent/15 font-semibold text-ink"
                      : "border-edge-strong bg-surface-sunken text-ink-muted hover:border-accent hover:text-ink"
                  }`}
                >
                  {g === "non-binary" ? "Non-Binary" : g === "unspecified" ? "Prefer not to say" : g}
                </button>
              ))}
            </div>
          </fieldset>
        </div>
      )}

      <div className="rounded-panel border border-edge bg-surface-raised p-3 text-[11px] text-ink-muted">
        <p className="uppercase tracking-[0.15em] text-ink-faint">Appearance Change Policy</p>
        <p className="mt-1">
          First model lock-in is <span className="text-success">free</span>. Every change after that costs
          <span className="text-warning"> {CHANGE_COST} credits</span>.
        </p>
        <p className="mt-1 text-ink-muted">Current credits: <span className="text-accent">{credits}</span></p>
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-panel border border-edge bg-surface-raised p-3">
        <button
          type="button"
          onClick={currentCost > 0 ? () => setConfirming(true) : saveAppearance}
          disabled={loading || (!setupMode && !hasChanged) || !canAfford}
          className="min-h-[44px] rounded-control bg-accent px-5 py-2 text-sm font-semibold text-accent-ink transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading
            ? "Saving..."
            : setupMode
            ? "Confirm Alien Model"
            : currentCost === 0
            ? "Save Appearance (Free)"
            : `Save Appearance (${currentCost} cr)`}
        </button>

        {!canAfford && currentCost > 0 ? (
          <p className="text-xs text-danger">Not enough credits for this change.</p>
        ) : null}

        {notice ? <p role="status" className="text-xs text-success">{notice}</p> : null}
        {error && !confirming ? <p role="alert" className="text-xs text-danger">{error}</p> : null}
      </div>

      {confirming && (
        <ConfirmDialog
          title={`Spend ${currentCost} credits?`}
          confirmLabel={`Pay ${currentCost} credits`}
          busy={loading}
          error={error}
          onConfirm={saveAppearance}
          onClose={() => {
            setConfirming(false);
            setError(null);
          }}
        >
          <p>
            Changing your look to {getStarterCharacter(selectedSlug).name} costs {currentCost} credits. You have{" "}
            {credits.toLocaleString("en-US")}.
          </p>
        </ConfirmDialog>
      )}
    </div>
  );
}
