import type { Finish, WearPiece, WearRecipe } from "./types";

const look = (pieces: readonly WearPiece[], main: string, trim: string, glow: string, finish: Finish, trimFinish: Finish): WearRecipe =>
  ({ pieces, main, trim, glow, finish, trimFinish });

/** How each armour in equipment-data.ts looks when it is worn. */
export const ARMOR_LOOKS: Readonly<Record<string, WearRecipe>> = {
  // Gray: issued kit, mostly cloth
  "Trainee Vest": look(["vest"], "#8d949c", "#e0742f", "#ffb35c", "cloth", "matte"),
  "B21 Field Jacket": look(["jacket"], "#4c5b4f", "#c9b48a", "#ffb35c", "cloth", "leather"),
  "Riot Pads": look(["vest", "pads", "greaves"], "#2f353c", "#aab2ba", "#ffb35c", "matte", "steel"),
  "Recon Harness": look(["harness", "bracers"], "#6b5138", "#8f989f", "#6df2c0", "leather", "steel"),
  "Ceramic Plate Carrier": look(["plate"], "#d9d4c7", "#5d646b", "#ffb35c", "ceramic", "matte"),
  "Enforcer Shell": look(["plate", "pads", "bracers", "greaves"], "#39424d", "#c3cad1", "#ffd05c", "steel", "steel"),
  // Green: field agents
  "Agent's Overcoat": look(["coat"], "#3a4638", "#a98b52", "#7dffa0", "leather", "leather"),
  "Nano-Mesh Suit": look(["suit"], "#2d3c38", "#73d99a", "#4dffa0", "steel", "steel"),
  "Blast Vest MK-III": look(["plate", "vest", "heavy"], "#56663d", "#2b3027", "#c6ff5c", "matte", "matte"),
  "Thermal Wrap": look(["mantle", "suit"], "#c9c3b2", "#d7703a", "#ff9a4d", "cloth", "leather"),
  "Stealth Shroud": look(["suit", "cape"], "#1e2a29", "#31504a", "#3ddc97", "cloth", "matte"),
  "Bulwark Frame": look(["exo", "plate"], "#7d8a72", "#2c332d", "#7dff8f", "steel", "matte"),
  // Blue: tactical
  "Tac-Ops Rig": look(["plate", "harness", "greaves", "bracers"], "#2d4258", "#8fa9bf", "#4dc8ff", "matte", "steel"),
  "Shock Absorber Suit": look(["suit", "pads", "greaves"], "#37577a", "#e8b64a", "#5cd0ff", "matte", "steel"),
  "Hazmat Carapace": look(["suit", "plate", "pack"], "#e3b92f", "#23282d", "#6de5ff", "ceramic", "matte"),
  "Deflector Mantle": look(["mantle", "ring", "bracers"], "#b8cbd8", "#3b7fae", "#58d4ff", "chrome", "steel"),
  "Juggernaut Plating": look(["plate", "heavy", "tassets", "greaves", "bracers"], "#2f6d99", "#d5dde3", "#7fe0ff", "steel", "steel"),
  "Ghost Weave": look(["suit", "cape"], "#a9c6d4", "#dff4ff", "#9fe8ff", "shell", "chrome"),
  // Amber: special operations
  "Sentinel Chassis": look(["exo", "plate", "pads", "greaves"], "#c28a2c", "#33302b", "#ffc247", "steel", "steel"),
  "Inferno Guard": look(["plate", "heavy", "greaves", "bracers"], "#3a2721", "#e2642a", "#ff7a1f", "steel", "steel"),
  "Mirage Shell": look(["suit", "panels"], "#d7b77c", "#fff0cf", "#ffd27a", "shell", "chrome"),
  "Fortress Coat": look(["coat", "heavy"], "#6d5632", "#d9a743", "#ffcf66", "leather", "steel"),
  "Predator's Hide": look(["chitin", "tassets"], "#5b4a2a", "#e6d2a0", "#ffb02e", "shell", "matte"),
  "Colossus Rig": look(["exo", "plate", "heavy", "tassets", "greaves"], "#d99a22", "#4a4338", "#ffb92e", "steel", "steel"),
  // Red: black ops
  "Shadow Skin": look(["suit", "bracers"], "#15151a", "#56212a", "#ff3d52", "void", "void"),
  "Reactor Plate": look(["plate", "pack", "pads", "greaves"], "#4a4d52", "#a92a2a", "#ff4b33", "steel", "steel"),
  "Graviton Aegis": look(["plate", "ring", "pads"], "#552029", "#d5a5a5", "#ff5f6e", "chrome", "chrome"),
  "Hardlight Barrier": look(["suit", "panels", "bracers"], "#3b1d22", "#ff8d83", "#ff5548", "steel", "chrome"),
  "Eclipse Mantle": look(["mantle", "cape", "suit"], "#191014", "#c23a3a", "#ff4a3a", "cloth", "chrome"),
  "Dreadnaught Exo": look(["exo", "plate", "heavy", "tassets", "greaves", "bracers"], "#8d1f22", "#2a2426", "#ff5a3c", "steel", "steel"),
  // Violet: grown, not made
  "Chitin Integument": look(["chitin", "greaves", "bracers"], "#553a78", "#a587d6", "#c98bff", "shell", "shell"),
  "Hive-Woven Cloak": look(["cape", "mantle", "chitin"], "#7d5c9e", "#e2c46a", "#ffd45c", "cloth", "shell"),
  "Psionic Ward": look(["suit", "ring", "mantle"], "#4a3a72", "#dcc8ff", "#c79bff", "cloth", "chrome"),
  "Xenograft Suit": look(["suit", "chitin", "spores"], "#7a4a86", "#d98fb4", "#ff9be0", "shell", "shell"),
  "Spore Cocoon": look(["chitin", "spores", "greaves"], "#5f7a4a", "#b9a0d8", "#d6ff7a", "shell", "matte"),
  "Void Carapace": look(["chitin", "heavy", "tassets", "greaves"], "#1d1430", "#6e46b0", "#a45cff", "void", "shell"),
  // Black: ultra classified
  "Antimatter Shroud": look(["coat", "cape", "ring"], "#14161b", "#cfd8e3", "#e9f4ff", "cloth", "chrome"),
  "Quantum Lattice": look(["suit", "panels", "ring"], "#aeb9c6", "#f2f7ff", "#cfeaff", "chrome", "chrome"),
  "Singularity Shell": look(["plate", "heavy", "ring", "greaves", "bracers"], "#0e1016", "#dfe7f0", "#b7d4ff", "void", "chrome"),
  "Warden's Resolve": look(["plate", "cape", "heavy", "greaves", "bracers"], "#dbe2ea", "#39475a", "#9fd0ff", "chrome", "steel"),
  "Extinction Plate": look(["plate", "heavy", "shards", "tassets", "greaves"], "#23262c", "#c9d2dc", "#ff6a4a", "void", "chrome"),
  "Paradox Barrier": look(["suit", "panels", "mantle", "ring"], "#e6ecf4", "#7e8fa6", "#d9e6ff", "shell", "chrome"),
  // Omega: one of each
  "The Founder's Coat": look(["coat", "mantle", "bracers"], "#2a2140", "#e8b93c", "#ffd866", "cloth", "chrome"),
  "Abyssal Membrane": look(["chitin", "cape", "spores", "greaves"], "#0f3b40", "#e0b84a", "#4dffe0", "shell", "chrome"),
  "Godshield Mantle": look(["plate", "mantle", "ring", "heavy", "greaves"], "#f0c64a", "#fff4d2", "#fff0a8", "chrome", "chrome"),
  "Veil of Redaction": look(["suit", "cape", "mantle"], "#08080a", "#e6bd45", "#ffe08a", "void", "chrome"),
  "PROTOCOL ALPHA": look(["plate", "heavy", "panels", "cape", "tassets", "greaves", "bracers"], "#f4f1e6", "#e0ac2b", "#ffd24a", "ceramic", "chrome"),
};
