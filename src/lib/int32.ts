/** Money and counters are Postgres `Int` columns; this is the largest value they hold. */
export const INT32_MAX = 2_147_483_647;

/**
 * How much of `gain` can be added to `balance` without passing INT32_MAX.
 * Never negative.
 */
export function creditsHeadroom(balance: number, gain: number): number {
  return Math.max(0, Math.min(gain, INT32_MAX - balance));
}
