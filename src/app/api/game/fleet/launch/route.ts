import { launch } from "@/lib/fleet/server/launch";
import { fleetCommandRoute, idSchema, requestKeySchema, shipsSchema } from "@/lib/fleet/server/http";
import { z } from "zod";

const schema = z.object({ holdingKey: idSchema, ships: shipsSchema, requestKey: requestKeySchema }).strict();

export const POST = fleetCommandRoute("launch", schema, launch);
