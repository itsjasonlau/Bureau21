"use client";

import { useState } from "react";
import { signOut } from "next-auth/react";
import { NameForm } from "@/components/game/settings/name-form";
import { ShortcutsForm, type Shortcut } from "@/components/game/settings/shortcuts-form";
import { ThemePicker } from "@/components/game/settings/theme-picker";
import { ActionButton } from "@/components/ui/action-button";
import { Panel } from "@/components/ui/panel";

interface SettingsClientProps {
  currentTheme: string;
  currentQuicklinks: Shortcut[];
  currentCallsign: string;
}

export function SettingsClient({ currentTheme, currentQuicklinks, currentCallsign }: SettingsClientProps) {
  const [isLeaving, setIsLeaving] = useState(false);

  return (
    <div className="space-y-4">
      <NameForm current={currentCallsign} />
      <ThemePicker current={currentTheme} />
      <ShortcutsForm current={currentQuicklinks} />

      <Panel className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[18px] font-semibold text-ink">Sign out</h2>
          <p className="mt-1 text-[15px] text-ink-muted">You will need to sign in again on this device.</p>
        </div>
        <ActionButton
          variant="danger"
          loading={isLeaving}
          loadingLabel="Signing out"
          onClick={() => {
            setIsLeaving(true);
            signOut({ callbackUrl: "/" }).catch(() => setIsLeaving(false));
          }}
        >
          Sign out
        </ActionButton>
      </Panel>
    </div>
  );
}
