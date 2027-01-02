/** Inputs at 16px, so phones do not zoom in when one is tapped. */
const FIELD = "block w-full min-h-[44px] rounded-control border px-3 py-2.5 text-[16px] leading-relaxed focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1";

/** A field on a dark panel. */
export const PANEL_FIELD = `${FIELD} border-edge-strong bg-surface-sunken text-ink placeholder:text-ink-faint focus-visible:outline-accent`;

/** A field on a sheet of paper. */
export const PAPER_FIELD = `${FIELD} border-[rgb(var(--t-paper-faint))] bg-white/40 text-[rgb(var(--t-paper-ink))] placeholder:text-[rgb(var(--t-paper-faint))] focus-visible:outline-[rgb(var(--t-paper-ink))]`;

export const PAPER_LABEL = "mb-1.5 block text-[14px] font-semibold";
export const PAPER_FAINT = "text-[rgb(var(--t-paper-faint))]";
export const PAPER_BAD = "text-[rgb(var(--t-stamp-bad))]";
