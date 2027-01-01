import Link from "next/link";

const VIEWS = [
  { key: "map", label: "Sector map", href: "/war" },
  { key: "standings", label: "Season standings", href: "/war/standings" },
] as const;

/** The two sides of Fleet Command. */
export function WarViews({ current }: { current: (typeof VIEWS)[number]["key"] }) {
  return (
    <nav aria-label="Fleet Command views" className="flex gap-6 border-b border-edge">
      {VIEWS.map(({ key, label, href }) => (
        <Link
          key={key}
          href={href}
          aria-current={key === current ? "page" : undefined}
          className={`-mb-px inline-flex min-h-[44px] items-center border-b-2 text-sm font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent ${
            key === current ? "border-accent text-ink" : "border-transparent text-ink-muted hover:border-ink-faint hover:text-ink"
          }`}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
