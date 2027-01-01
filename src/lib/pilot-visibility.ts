import type { Prisma } from "@prisma/client";

/** Pilots other players may find: account in good standing, onboarding finished. */
export const FINDABLE_PILOT = {
  appearanceNeedsSetup: false,
  user: { suspended: false },
} satisfies Prisma.PilotStateWhereInput;
