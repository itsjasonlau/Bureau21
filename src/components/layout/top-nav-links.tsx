"use client";

import { isActivePath, topNavLinks } from "@/lib/navigation";
import Link from "next/link";
import { usePathname } from "next/navigation";

/** Desktop header links. The current page's link is highlighted. */
export function TopNavLinks() {
  const pathname = usePathname();
  return topNavLinks.map((link) => {
    const isActive = isActivePath(pathname, link.href);
    return (
      <Link
        key={link.label}
        href={link.href}
        aria-current={isActive ? "page" : undefined}
        className={`rounded-chip px-2 py-1 transition-colors duration-150 hover:bg-accent/10 hover:text-accent ${
          isActive ? "font-black text-accent" : ""
        }`}
      >
        {link.label}
      </Link>
    );
  });
}
