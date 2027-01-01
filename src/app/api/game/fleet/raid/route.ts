import { fleetCommandRoute, requestKeySchema, shipsSchema } from "@/lib/fleet/server/http";
import { raid } from "@/lib/fleet/server/raid";
import { toReportView } from "@/lib/fleet/server/views";
import { z } from "zod";

const schema = z
  .object({ tier: z.enum(["picket", "convoy", "flotilla"]), ships: shipsSchema, requestKey: requestKeySchema })
  .strict();

export const POST = fleetCommandRoute("raid", schema, async (who, input) =>
  toReportView(await raid(who, input), who.pilotId),
);
