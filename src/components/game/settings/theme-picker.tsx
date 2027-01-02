"use client";

import { useRef, useState, type CSSProperties } from "react";
import { Panel } from "@/components/ui/panel";
import { themes, type ThemeId } from "@/lib/themes";
import { saveSetting } from "./save-setting";

const THEME_COOKIE = "bureau21-theme";
const THEME_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365;

// Daylight only renders correctly on screens built from the design tokens; some
// of the game still has hardcoded dark panels. Until that is finished it is
// offered only to pilots who already chose it, so they can switch away.
const UNFINISHED_THEMES: readonly ThemeId[] = ["light"];

// The other themes set their tokens on any [data-theme] element. Original has
// none of its own, so its preview names the :root values from globals.css.
const ORIGINAL_TOKENS = {
  "--t-backdrop": "8 15 19", "--t-surface": "10 18 24", "--t-edge-strong": "74 101 110", "--t-ink": "234 241 238", "--t-accent": "190 239 223",
} as CSSProperties;

// Read by the root layout on the next request so the theme survives reloads.
function persistThemeCookie(themeId: ThemeId) {
  document.cookie = `${THEME_COOKIE}=${themeId};path=/;max-age=${THEME_COOKIE_MAX_AGE_SECONDS};samesite=lax`;
}

function showTheme(themeId: ThemeId) {
  if (themeId === "original") document.documentElement.removeAttribute("data-theme");
  else document.documentElement.setAttribute("data-theme", themeId);
}

export function ThemePicker({ current }: { current: string }) {
  const [active, setActive] = useState(current);
  // Saves run one after another, so the last colours picked are the ones kept.
  const saving = useRef<Promise<unknown>>(Promise.resolve());
  const latest = useRef(current);
  const [saved, setSaved] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const offered = themes.filter((theme) => !UNFINISHED_THEMES.includes(theme.id) || theme.id === current);

  async function choose(themeId: ThemeId, name: string) {
    latest.current = themeId;
    setActive(themeId);
    setSaved(null);
    setError(null);
    showTheme(themeId);
    persistThemeCookie(themeId);
    const save = saving.current.then(() => saveSetting({ theme: themeId }));
    saving.current = save;
    const problem = await save;
    if (latest.current !== themeId) return;
    if (problem) setError("These colours are on in this browser, but your account did not save them.");
    else setSaved(name);
  }

  return (
    <Panel>
      <fieldset>
        <legend className="text-[18px] font-semibold text-ink">Colours</legend>
        <p className="mt-1 text-[15px] text-ink-muted">Changes how the whole game looks for you. It saves when you pick one.</p>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {offered.map((theme) => (
            <label
              key={theme.id}
              className="flex cursor-pointer flex-col overflow-hidden rounded-control border border-edge-strong transition-colors hover:border-ink-muted has-[:checked]:border-accent has-[:checked]:bg-accent/10 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent"
            >
              <input type="radio" name="theme" value={theme.id} checked={active === theme.id} onChange={() => choose(theme.id, theme.name)} className="sr-only" />
              <ThemePreview id={theme.id} />
              <span className="flex min-h-[44px] items-center justify-between gap-2 px-3 text-[15px] font-semibold text-ink">
                {theme.name}
                {active === theme.id ? <span className="text-[13px] text-accent">In use</span> : null}
              </span>
              {UNFINISHED_THEMES.includes(theme.id) ? <span className="px-3 pb-2 text-[14px] text-ink-muted">Not finished. Some pages still show dark boxes.</span> : null}
            </label>
          ))}
        </div>
      </fieldset>
      <p role="status" className={`text-[14px] text-success ${saved ? "mt-3" : ""}`}>{saved ? `Saved. You are using ${saved}.` : ""}</p>
      {error ? <p role="alert" className="mt-3 text-[14px] text-danger">{error}</p> : null}
    </Panel>
  );
}

/** A tiny page in the theme's own colours. */
function ThemePreview({ id }: { id: ThemeId }) {
  return (
    <span aria-hidden="true" data-theme={id} style={id === "original" ? ORIGINAL_TOKENS : undefined} className="block bg-backdrop p-3">
      <span className="block rounded-chip border border-edge-strong bg-surface p-2">
        <span className="block h-1.5 w-2/3 bg-ink" />
        <span className="mt-2 block h-3 w-1/3 rounded-chip bg-accent" />
      </span>
    </span>
  );
}
