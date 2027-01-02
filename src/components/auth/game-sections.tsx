import Image, { getImageProps } from "next/image";
import styles from "./landing-experience.module.css";

const OUTFITS = [
  { src: "/landing/gear-issued.webp", alt: "A purple pilot in a padded vest, holding a baton" },
  { src: "/landing/gear-field.webp", alt: "The same pilot in green armor with a metal frame, holding a long lance" },
  { src: "/landing/gear-coat.webp", alt: "The same pilot in a long purple coat with gold edges, holding a gold scythe" },
  { src: "/landing/gear-gold.webp", alt: "The same pilot in gold armor, with a blue sword and a round gold shield" },
] as const;

export function GearSection() {
  return (
    <section aria-labelledby="gear-title">
      <div className={styles.intro}>
        <h2 id="gear-title">Gear you can see on your pilot</h2>
        <p>Buy armor, weapons, shields and engines, or find them on patrol. Other players see what you have on.</p>
      </div>
      <div className={styles.outfits}>
        {OUTFITS.map(({ src, alt }) => (
          <Image key={src} src={src} alt={alt} width={615} height={810} sizes="(max-width: 760px) 46vw, 300px" />
        ))}
      </div>
    </section>
  );
}

interface Shot { src: string; width: number; height: number }

/** One picture from the game, with its own crop for phones. */
function GameShot({ alt, wide, phone }: { alt: string; wide: Shot; phone: Shot }) {
  const large = getImageProps({ ...wide, alt, sizes: "(max-width: 1000px) 90vw, 820px" }).props;
  const small = getImageProps({ ...phone, alt, sizes: "90vw" }).props;
  return (
    <picture>
      <source media="(max-width: 760px)" srcSet={small.srcSet} sizes={small.sizes} width={small.width} height={small.height} />
      <img {...large} alt={alt} className={styles.picture} />
    </picture>
  );
}

export function FightSection() {
  return (
    <section aria-labelledby="fight-title" className={styles.fight}>
      <div>
        <h2 id="fight-title">Fights against other players</h2>
        <p>Train in the Gym, put on your best gear and pick a pilot near your level. Then watch the fight play out in 3D.</p>
      </div>
      <GameShot
        alt="A green pilot in red armor hits a purple pilot with a lance."
        wide={{ src: "/landing/fight.webp", width: 1344, height: 662 }}
        phone={{ src: "/landing/fight-close.webp", width: 800, height: 550 }}
      />
    </section>
  );
}

export function GardenSection() {
  return (
    <section aria-labelledby="garden-title">
      <div className={styles.intro}>
        <h2 id="garden-title">A garden in space</h2>
        <p>Plant seeds, pick the crops when they are ripe and sell them for credits. Save up to open more domes.</p>
      </div>
      <Image
        src="/landing/garden.webp"
        alt="Five glass domes full of bright plants, joined by bridges high above a blue planet. A sixth dome is still dark."
        width={2000}
        height={1125}
        sizes="(max-width: 760px) 180vw, 100vw"
        className={styles.garden}
      />
    </section>
  );
}

export function FleetSection() {
  return (
    <section aria-labelledby="fleet-title" className={styles.fleet}>
      <div>
        <h2 id="fleet-title">A fleet to take land with</h2>
        <p>Build ships and beat the pirates to win your first place on the map. Then go after land that other players hold.</p>
        <p>You can take land once your account is 3 days old.</p>
        <Image src="/game/fleet/ships/inspector.webp" alt="A long warship with lit windows" width={1024} height={640} sizes="(max-width: 760px) 80vw, 400px" className={styles.warship} />
      </div>
      <GameShot
        alt="The sector map: a space station in the middle and twelve places around it. Pirates hold eleven and a player holds one."
        wide={{ src: "/landing/sector-map.webp", width: 1800, height: 1112 }}
        phone={{ src: "/landing/sector-map-tall.webp", width: 780, height: 1372 }}
      />
    </section>
  );
}
