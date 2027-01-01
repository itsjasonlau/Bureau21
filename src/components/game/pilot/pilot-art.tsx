import Image from "next/image";
import type { CSSProperties } from "react";
import { cx } from "@/components/ui/cx";
import { getStarterCharacter, pilotFigureSrc, pilotPortraitSrc } from "@/lib/starter-characters";
import styles from "./pilot.module.css";

/** Gives everything inside the pilot's own colour as --pilot. */
export function pilotColour(slug?: string | null): CSSProperties {
  return { "--pilot": getStarterCharacter(slug).glow } as CSSProperties;
}

interface PilotAvatarProps {
  slug?: string | null;
  /** Side of the square, in CSS pixels. */
  size?: number;
  /** For a picture that only repeats one already described nearby. */
  decorative?: boolean;
  className?: string;
}

/** Small head and shoulders for lists. An unknown slug shows the first pilot. */
export function PilotAvatar({ slug, size = 40, decorative = false, className }: PilotAvatarProps) {
  const character = getStarterCharacter(slug);
  const drawn = Math.round(size * 1.22);
  return (
    <span className={cx(styles.avatar, className)} style={{ ...pilotColour(slug), width: size, height: size }}>
      <Image
        src={pilotPortraitSrc(character)}
        alt={decorative ? "" : `Portrait of ${character.name}`}
        width={drawn}
        height={drawn}
        draggable={false}
      />
    </span>
  );
}

interface PilotFigureProps {
  slug?: string | null;
  /** Widest the picture is drawn, as an img sizes value. */
  sizes: string;
  /** The first thing on the page: load it straight away. */
  eager?: boolean;
  decorative?: boolean;
  mirrored?: boolean;
  beaten?: boolean;
  className?: string;
}

/** The pilot standing, head to boots. The parent sets the width. */
export function PilotFigure({ slug, sizes, eager = false, decorative = false, mirrored = false, beaten = false, className }: PilotFigureProps) {
  const character = getStarterCharacter(slug);
  return (
    <span className={cx(styles.figure, mirrored && styles.mirrored, beaten && styles.beaten, className)} style={pilotColour(slug)}>
      <Image
        src={pilotFigureSrc(character)}
        alt={decorative ? "" : `${character.name} standing: ${character.look}`}
        fill
        sizes={sizes}
        loading={eager ? "eager" : "lazy"}
        fetchPriority={eager ? "high" : undefined}
        draggable={false}
      />
    </span>
  );
}
