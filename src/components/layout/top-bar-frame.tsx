import { MobileTabBar } from "@/components/layout/mobile-tab-bar";
import { PAGE_EDGE, PAGE_WIDTH } from "@/components/layout/page-frame";
import { TopNavLinks } from "@/components/layout/top-nav-links";
import { cx } from "@/components/ui/cx";
import { Toaster } from "@/components/ui/toaster";
import { lobbyLink, type BureauNavLink } from "@/lib/navigation";
import Link from "next/link";
import type { ReactNode } from "react";

interface TopBarFrameProps {
  isAdmin: boolean;
  quicklinks: BureauNavLink[];
  /** Right-hand pilot summary; loading skeletons pass a placeholder. */
  pilotSlot: ReactNode;
  /** Optional strip under the header row (e.g. the email-verification banner from #19). */
  banner?: ReactNode;
}

/**
 * The in-game header and mobile tab bar without any data fetching, so route
 * loading skeletons can render the same chrome the page will.
 */
export function TopBarFrame({ isAdmin, quicklinks, pilotSlot, banner = null }: TopBarFrameProps) {
  return (
    <>
      <header className={cx("sticky top-0 z-50 border-b border-edge bg-backdrop/85 py-2 backdrop-blur", PAGE_EDGE)}>
        <div className={cx(PAGE_WIDTH, "flex items-center justify-between gap-3")}>
          <div className="flex min-w-0 items-center gap-4">
            <Link
              href={lobbyLink.href}
              aria-label={`Bureau 21 ${lobbyLink.label}`}
              className="font-display shrink-0 whitespace-nowrap text-[18px] font-bold text-ink"
            >
              Bureau 21
            </Link>
            <nav className="hidden min-w-0 items-center gap-1 overflow-x-auto whitespace-nowrap py-1 text-[13px] [scrollbar-width:thin] font-semibold xl:text-[14px] text-ink-muted lg:flex">
              <TopNavLinks />
              {quicklinks.length > 0 && (
                <>
                  <span aria-hidden="true" className="text-ink-faint">|</span>
                  {quicklinks.map((link, i) => (
                    <Link
                      key={`ql-${i}`}
                      href={link.href}
                      className="rounded-chip px-1 text-warning transition-colors hover:text-ink"
                    >
                      {link.label}
                    </Link>
                  ))}
                </>
              )}
              {isAdmin ? (
                <Link href="/admin" className="rounded-chip px-1 text-warning transition-colors hover:text-ink">
                  Admin
                </Link>
              ) : null}
            </nav>
          </div>
          {pilotSlot}
        </div>
        {banner}
      </header>
      <MobileTabBar isAdmin={isAdmin} quicklinks={quicklinks} />
      <Toaster />
    </>
  );
}
