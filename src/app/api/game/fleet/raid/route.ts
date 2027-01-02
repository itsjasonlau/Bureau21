import { fleetCommandRoute, requestKeySchema, shipsSchema } from "@/lib/fleet/server/http";
import { raid } from "@/lib/fleet/server/raid";
import { toReportView } from "@/lib/fleet/server/views";
import { RAID_TIERS } from "@/lib/fleet/types";
import { z } from "zod";

const schema = z
  .object({ tier: z.enum(RAID_TIERS), ships: shipsSchema, requestKey: requestKeySchema })
  .strict();

export const POST = fleetCommandRoute("raid", schema, async (who, input) =>
  toReportView(await raid(who, input), who.pilotId),
);
