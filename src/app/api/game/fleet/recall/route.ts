import { recall } from "@/lib/fleet/server/land";
import { fleetCommandRoute, idSchema } from "@/lib/fleet/server/http";
import { z } from "zod";

const schema = z.object({ fleetId: idSchema }).strict();

export const POST = fleetCommandRoute("recall", schema, recall);
