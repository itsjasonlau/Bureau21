"use client";

import { ConfirmDialog } from "@/components/game/fleet/fleet-dialog";
import { PilotPicker } from "@/components/game/pilot/pilot-picker";
import { PANEL_FIELD } from "@/components/game/comms/field";
import { ActionButton } from "@/components/ui/action-button";
import { getStarterCharacter } from "@/lib/starter-characters";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

const GENDER_NAMES: Record<Gender, string> = { male: "Male", female: "Female", "non-binary": "Non-binary", unspecified: "Prefer not to say" };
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
  const blocker = !canAfford ? `A new look costs ${CHANGE_COST} credits.` : !setupMode && !hasChanged ? "Pick a different look to save it." : null;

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
        setError(data?.error ?? "Your new look was not saved.");
        return;
      }

      setConfirming(false);
      setCredits(data.credits);
      setSelections(data.appearanceSelections);
      setNotice(
        data.spentCredits > 0
          ? `Your new look is saved. You paid ${data.spentCredits} credits.`
          : "Your look is saved. It was free."
      );

      if (setupMode) {
        router.push("/lobby");
        router.refresh();
        return;
      }

      router.refresh();
    } catch {
      setError("Connection error. Try again.");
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
              <span className="text-[14px] font-semibold text-ink">Pilot name</span>
              <input
                type="text"
                value={callsign}
                onChange={(e) => setCallsign(e.target.value)}
                placeholder="Make up a pilot name"
                aria-describedby="callsign-hint"
                maxLength={24}
                className={`${PANEL_FIELD} mt-1.5`}
              />
              <p id="callsign-hint" className="mt-1 text-[14px] text-ink-muted">
                Every player can see this. Do not use your real name.
              </p>
              <p className="mt-1 text-[14px] text-ink-muted">{callsign.length}/24 characters</p>
            </label>
          ) : (
            <div>
              <p className="text-[14px] font-semibold text-ink">Pilot name</p>
              <p className="mt-1.5 break-words text-lg font-semibold text-ink">{initialCallsign}</p>
              <p className="mt-1 text-[14px] text-ink-muted">You can change it later in Settings.</p>
            </div>
          )}

          <fieldset>
            <legend className="text-[14px] font-semibold text-ink">Gender</legend>
            <div className="mt-1.5 grid grid-cols-2 gap-2">
              {(["male", "female", "non-binary", "unspecified"] as Gender[]).map((g) => (
                <button
                  key={g}
                  type="button"
                  aria-pressed={gender === g}
                  onClick={() => setGender(g)}
                  className={`min-h-[44px] rounded-control border px-3 py-2.5 text-[14px] transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent ${
                    gender === g
                      ? "border-accent bg-accent/15 font-semibold text-ink"
                      : "border-edge-strong bg-surface-sunken text-ink-muted hover:border-accent hover:text-ink"
                  }`}
                >
                  {GENDER_NAMES[g]}
                </button>
              ))}
            </div>
          </fieldset>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <ActionButton
          variant="primary"
          onClick={currentCost > 0 ? () => setConfirming(true) : saveAppearance}
          disabled={blocker !== null}
          loading={loading}
          loadingLabel="Saving"
          aria-describedby="appearance-note"
        >
          {setupMode ? "Start playing" : currentCost === 0 ? "Save for free" : `Save for ${currentCost} credits`}
        </ActionButton>
        <p id="appearance-note" className="text-[14px] text-ink-muted">
          {blocker ? `${blocker} ` : ""}
          {currentCost === 0 ? `Your first look is free. A new one later costs ${CHANGE_COST} credits.` : `You have ${credits.toLocaleString("en-US")} credits.`}
        </p>
        {notice ? <p role="status" className="text-[14px] text-success">{notice}</p> : null}
        {error && !confirming ? <p role="alert" className="text-[14px] text-danger">{error}</p> : null}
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
