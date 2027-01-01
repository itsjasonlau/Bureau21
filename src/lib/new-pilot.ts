/**
 * Cooldown stamps for a pilot being created. The database defaults both to
 * "now", which would make a new pilot wait before their first claim. Use only
 * when creating a pilot: writing this to an existing one is a free claim.
 */
export function readyCooldowns() {
  return { lastDockAt: new Date(0), lastFabAt: new Date(0) };
}
