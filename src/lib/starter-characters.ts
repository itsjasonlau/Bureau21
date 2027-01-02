/** How a character plays differently. */
export type CharacterDifference = {
  label: string;
  detail: string;
};

export type StarterCharacter = {
  slug: string;
  name: string;
  title: string;
  summary: string;
  /** What the pictures show, for alt text. Looks only, never abilities. */
  look: string;
  glow: string;
  /** Only for a rule the code really applies to this character. The others differ in looks alone. */
  difference?: CharacterDifference;
};

export const defaultStarterCharacter = "base-red";

export const starterCharacters: StarterCharacter[] = [
  {
    slug: "base-red",
    name: "Unit 754",
    title: "Faultborn OOPZ Labs",
    summary: "Obsidian shell threaded with molten fractures and a live reactor core.",
    look: "a red, cracked head with two short horns, a red collar and a grey work suit, hands relaxed",
    glow: "#ff4937",
  },
  {
    slug: "base-green",
    name: "Unit 872",
    title: "Lower Deck Trickster",
    summary: "Neon poison circuits and corrosive humor from the worst decks in the station.",
    look: "a green head with pointed ears and goggles pushed up, a yellow collar and a green work suit, one hand raised in a wave",
    glow: "#39ff14",
  },
  {
    slug: "base-onyx",
    name: "Unit 617",
    title: "Silent Navigator",
    summary: "Polished onyx chassis laced with cyan signal lines and deep-space optics.",
    look: "a black head with glowing cyan lines and a ring over one eye, a white collar and a long blue coat",
    glow: "#00e5ff",
  },
  {
    slug: "base-orange",
    name: "Unit 374",
    title: "Refinery Pilgrim",
    summary: "Brass-plated drifter threaded with refinery heat and old station signal marks.",
    look: "a brown stone head under a flat brass hat, an orange poncho and a watering can in one hand",
    glow: "#ff9d4d",
  },
  {
    slug: "base-purple",
    name: "Unit 481",
    title: "Recovery Unit",
    summary: "Midnight medical chassis with violet repair seams and surgical patience.",
    look: "a purple, stitched head with a tall crest, a white collar and a purple work suit with a shoulder strap",
    glow: "#b07dff",
  },
  {
    slug: "base-white",
    name: "Unit 841",
    title: "Cryo Archivist",
    summary: "Marble-white frame with faint cryo filaments and archival precision.",
    look: "a white head with a crown of ice spikes, pale blue work clothes and a green pod held up in one hand",
    glow: "#b0e0ff",
  },
  {
    slug: "base-yellow",
    name: "Unit 627",
    title: "Signal Choir",
    summary: "Cathedral-grade comms construct laced with gold static and halo interference.",
    look: "a gold head with a ring behind it, a yellow collar and a blue work suit, one fist raised",
    glow: "#ffd866",
    difference: {
      label: "its Confidence bonus grows half as fast",
      detail:
        "Confidence can grow to 100 instead of 50, but the critical hit bonus is only full at 100. Until then, the same Confidence gives half the bonus other units get.",
    },
  },
];

// Map legacy SVG-era slugs to current image-based characters
const LEGACY_SLUG_MAP: Record<string, string> = {
  "ember-754": "base-red",
  "void-monk": "base-onyx",
  "copper-saint": "base-orange",
  "glacier-wisp": "base-white",
  "toxin-jester": "base-green",
  "seraph-static": "base-yellow",
  "night-suture": "base-purple",
  "rust-halo": "base-red",
  "cinder-veil": "base-onyx",
  "solar-ivy": "base-green",
};

export function getStarterCharacter(slug?: string | null): StarterCharacter {
  if (!slug) return starterCharacters[0];
  const resolved = LEGACY_SLUG_MAP[slug] ?? slug;
  return starterCharacters.find((c) => c.slug === resolved) ?? starterCharacters[0];
}

const PILOT_ART = "/game/world/pilots";

/** Head and shoulders, 512 x 512, transparent, cut straight at the bottom edge. */
export function pilotPortraitSrc(character: StarterCharacter): string {
  return `${PILOT_ART}/${character.slug}-portrait.webp`;
}

/** Standing, 800 x 1200, transparent. */
export function pilotFigureSrc(character: StarterCharacter): string {
  return `${PILOT_ART}/${character.slug}-full.webp`;
}
