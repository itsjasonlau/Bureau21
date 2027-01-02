/** Most digits an amount box takes. The server refuses anything past 2,147,483,647. */
export const AMOUNT_DIGITS = 10;

/** What the player typed, as digits only. */
export function cleanAmount(text: string): string {
  return text.replace(/\D/g, "").replace(/^0+(?=\d)/, "").slice(0, AMOUNT_DIGITS);
}

/** An empty box counts as zero. */
export function amountOf(text: string): number {
  return text === "" ? 0 : Number(text);
}

export interface QuickAmount { label: string; value: number }

/** A quarter, half and all of what can be used, without repeats or zeros. */
export function quickAmounts(max: number, lowest = 1): QuickAmount[] {
  const shares = [{ label: "A quarter", part: 4 }, { label: "Half", part: 2 }, { label: "All", part: 1 }];
  return shares
    .map(({ label, part }) => ({ label, value: Math.floor(max / part) }))
    .filter(({ value }, i, all) => value >= lowest && all.findIndex((other) => other.value === value) === i);
}

export const whole = (value: number): string => value.toLocaleString("en-US");

export function countOf(value: number, one: string, many = `${one}s`): string {
  return `${whole(value)} ${value === 1 ? one : many}`;
}

/** "4 min 05 s", or "12 s" in the last minute. */
export function waitText(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return minutes > 0 ? `${minutes} min ${String(rest).padStart(2, "0")} s` : `${rest} s`;
}
