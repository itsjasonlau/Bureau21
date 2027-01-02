import Image from "next/image";
import Link from "next/link";
import { NAV_LABELS } from "@/lib/navigation";

/** The way into the garden: its own dome as the picture. */
export function GardenCard() {
  return (
    <Link
      href="/garden"
      className="group relative flex min-h-[148px] flex-1 items-end lg:max-h-[520px] overflow-hidden rounded-panel border border-edge focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
    >
      <Image
        src="/game/world/garden/poster-wide.webp"
        alt=""
        fill
        sizes="(max-width: 1023px) 100vw, 320px"
        className="object-cover transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transition-none"
      />
      <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-[#06110c] via-[#06110c]/45 to-transparent" />
      <span className="relative p-4 text-[#eaf1ee]">
        <span className="block text-lg font-semibold leading-tight">{NAV_LABELS.garden}</span>
        <span className="mt-1 block text-[14px] text-[#c9dad2]">Plant, water and sell your harvest</span>
      </span>
    </Link>
  );
}
