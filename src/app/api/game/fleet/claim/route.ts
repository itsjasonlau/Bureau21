import { claimOre } from "@/lib/fleet/server/land";
import { fleetCommandRoute, idSchema } from "@/lib/fleet/server/http";
import { z } from "zod";

const schema = z.object({ holdingKey: idSchema }).strict();

export const POST = fleetCommandRoute("claim", schema, claimOre);
