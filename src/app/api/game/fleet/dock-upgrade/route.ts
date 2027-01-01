import { DOCK_UPGRADES } from "@/lib/fleet/config";
import { upgradeDock } from "@/lib/fleet/server/dock";
import { fleetCommandRoute, requestKeySchema } from "@/lib/fleet/server/http";
import { z } from "zod";

const schema = z
  .object({ level: z.number().int().min(0).max(DOCK_UPGRADES.length), requestKey: requestKeySchema })
  .strict();

export const POST = fleetCommandRoute("dock-upgrade", schema, upgradeDock);
