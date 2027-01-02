import { YARD } from "@/lib/fleet/config";
import { smelt } from "@/lib/fleet/server/yard";
import { fleetCommandRoute, requestKeySchema } from "@/lib/fleet/server/http";
import { z } from "zod";

const schema = z.object({ ore: z.number().int().min(1).max(YARD.CAPACITY_MAX), requestKey: requestKeySchema }).strict();

export const POST = fleetCommandRoute("smelt", schema, smelt);
