import Image from "next/image";
import type { CSSProperties } from "react";
import { cx } from "@/components/ui/cx";
import { itemColour, pictureSrc } from "@/lib/wardrobe/picture";
import styles from "./gear.module.css";

interface ItemPictureProps {
  name: string;
  type: string;
  tier: number;
  /** Side of the square in CSS pixels. Leave out to fill the parent's width. */
  size?: number;
  className?: string;
}

/** An item on its clearance colour. The name is always written next to it, so the picture stays silent. */
export function ItemPicture({ name, type, tier, size, className }: ItemPictureProps) {
  return (
    <span
      className={cx(styles.picture, className)}
      style={{ "--rank": itemColour(name, type, tier), ...(size ? { width: size } : {}) } as CSSProperties}
    >
      <Image src={pictureSrc(name)} alt="" width={size ?? 160} height={size ?? 160} draggable={false} />
    </span>
  );
}
