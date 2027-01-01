import { markReportSeen } from "@/lib/fleet/server/state";
import { fleetCommandRoute, idSchema } from "@/lib/fleet/server/http";
import { z } from "zod";

const schema = z.object({ battleId: idSchema }).strict();

export const POST = fleetCommandRoute("report-seen", schema, markReportSeen);
