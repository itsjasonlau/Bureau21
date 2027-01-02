import { tunnelNeonToLocalPostgres } from "./neon-tunnel";

/**
 * Import first: points Prisma at the fleet test database, which must be on this machine.
 * FLEET_TEST_DRIVER=neon runs the same tests through the driver production uses.
 */
const url = process.env.FLEET_TEST_DATABASE_URL;

export const hasTestDb = Boolean(url);

if (url) {
  const target = new URL(url);
  if (!["localhost", "127.0.0.1", "[::1]"].includes(target.hostname)) {
    throw new Error("FLEET_TEST_DATABASE_URL must point at localhost.");
  }
  if (process.env.FLEET_TEST_DRIVER === "neon") {
    // src/lib/prisma.ts picks the Neon driver when it sees this word in the URL.
    target.searchParams.set("application_name", "neon");
    tunnelNeonToLocalPostgres();
  } else {
    target.searchParams.set("connection_limit", "20");
  }
  process.env.DATABASE_URL = target.toString();
}
