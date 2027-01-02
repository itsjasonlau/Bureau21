import Image from "next/image";

/** The station seen from a ship coming in. */
export function StationView() {
  return (
    <div aria-hidden="true" className="ui-panel relative h-28 overflow-hidden sm:h-44">
      <Image
        src="/game/station-header.webp"
        alt=""
        fill
        sizes="(min-width: 1280px) 1280px, 100vw"
        loading="eager"
        fetchPriority="high"
        className="ui-art-drift object-cover object-[72%_50%]"
      />
    </div>
  );
}
