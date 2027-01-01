import { setDefenceHour } from "@/lib/fleet/server/land";
import { fleetCommandRoute, idSchema } from "@/lib/fleet/server/http";
import { z } from "zod";

const schema = z.object({ holdingKey: idSchema, hour: z.number().int().min(0).max(23) }).strict();

export const POST = fleetCommandRoute("defence-hour", schema, setDefenceHour);
