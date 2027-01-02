/** A few soft notes made in the browser, so there is nothing to download. Off until the player turns them on. */
type Note = readonly [pitch: number, start: number, length: number];

const TUNES: Readonly<Record<"pick" | "plant" | "land" | "ripe" | "sell" | "refuse", readonly Note[]>> = {
  pick: [[523, 0, 0.09], [784, 0.05, 0.14]],
  plant: [[196, 0, 0.12], [294, 0.07, 0.12]],
  land: [[1047, 0, 0.06]],
  ripe: [[659, 0, 0.16], [880, 0.1, 0.16], [1175, 0.2, 0.3]],
  sell: [[587, 0, 0.1], [740, 0.08, 0.1], [988, 0.16, 0.26]],
  refuse: [[233, 0, 0.14], [185, 0.1, 0.2]],
};
const VOLUME = 0.07;

let context: AudioContext | null = null;

export function play(tune: keyof typeof TUNES): void {
  context ??= new AudioContext();
  if (context.state === "suspended") void context.resume();
  const start = context.currentTime + 0.01;
  for (const [pitch, at, length] of TUNES[tune]) {
    const voice = context.createOscillator();
    const gain = context.createGain();
    voice.type = "triangle";
    voice.frequency.value = pitch * (1 + (Math.random() - 0.5) * 0.02);
    gain.gain.setValueAtTime(0, start + at);
    gain.gain.linearRampToValueAtTime(VOLUME, start + at + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + at + length + 0.08);
    voice.connect(gain).connect(context.destination);
    voice.start(start + at);
    voice.stop(start + at + length + 0.1);
  }
}
