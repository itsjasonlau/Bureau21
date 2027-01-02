import { LIMITS } from "@/lib/fleet/server/limits";
import { build } from "@/lib/fleet/server/yard";
import { fleetCommandRoute, requestKeySchema, shipKeySchema } from "@/lib/fleet/server/http";
import { z } from "zod";

const schema = z.object({
  ship: shipKeySchema,
  batches: z.number().int().min(1).max(LIMITS.MAX_BATCHES),
  requestKey: requestKeySchema,
}).strict();

export const POST = fleetCommandRoute("build", schema, build);
