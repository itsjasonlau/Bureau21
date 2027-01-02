import Image from "next/image";
import type { HeroRarity } from "@/lib/hero-data";
import { cx } from "@/components/ui/cx";
import { getMechaArt } from "./mecha-art";

type PortraitSize = "sm" | "md" | "bay";

const SIZE: Record<PortraitSize, { box: string; px: number }> = {
  sm: { box: "h-14 w-14", px: 56 },
  md: { box: "h-24 w-24", px: 96 },
  bay: { box: "h-64 w-full sm:h-80", px: 480 },
};

/** The renders are painted dark, so they get more light here. */
const ART_LIGHT = 1.35;

interface MechaPortraitProps {
  slug: string;
  rarity: HeroRarity;
  /** Accessible name; pass "" when a visible label already names the mecha. */
  alt: string;
  size?: PortraitSize;
  className?: string;
}

/**
 * Mecha render in a hangar-bay well. The well stays dark in every theme so the
 * art (painted for dark backgrounds) keeps its contrast; the ring takes the
 * rarity colour.
 */
export function MechaPortrait({ slug, rarity, alt, size = "md", className }: MechaPortraitProps) {
  const art = getMechaArt(slug, rarity);
  const { box, px } = SIZE[size];
  return (
    <div
      className={cx(
        "mecha-well relative shrink-0 overflow-hidden rounded-control",
        `rarity-${rarity}`,
        box,
        className,
      )}
    >
      <Image
        src={art.src}
        alt={alt}
        width={px}
        height={px}
        sizes={`${px}px`}
        className="h-full w-full object-contain p-1"
        style={{ filter: `hue-rotate(${art.hue}deg) brightness(${ART_LIGHT})` }}
      />
    </div>
  );
}
