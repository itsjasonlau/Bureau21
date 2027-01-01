/** Import first: points Prisma at the fleet test database, which must be on this machine. */
const url = process.env.FLEET_TEST_DATABASE_URL;

export const hasTestDb = Boolean(url);

if (url) {
  const target = new URL(url);
  if (!["localhost", "127.0.0.1", "[::1]"].includes(target.hostname)) {
    throw new Error("FLEET_TEST_DATABASE_URL must point at localhost.");
  }
  target.searchParams.set("connection_limit", "20");
  process.env.DATABASE_URL = target.toString();
}
