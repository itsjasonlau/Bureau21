/** Limits that bound the work of one request. Game numbers live in `fleet/config.ts`. */
export const LIMITS = {
  /** Fleets one pilot can have away from the station, garrisons aside. */
  FLEETS_AWAY: 12,
  /** Battles and arrivals settled in one transaction. */
  EVENTS_PER_TX: 10,
  /** Holding transactions per request. The rest waits for the next request. */
  SETTLE_TX_PER_REQUEST: 12,
  /** How long this server leaves a holding alone after it failed to settle. */
  BROKEN_HOLDING_MS: 60_000,
  COMMAND_ATTEMPTS: 3,
  TX_ATTEMPTS: 4,
  MAX_BATCHES: 2_000,
  MAX_SHIPS: 100_000,
  REPORTS: 20,
} as const;
