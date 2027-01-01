/**
 * Things that give the player nothing. The engine never reads most of them, and
 * log1 and log2 only lengthen the time wages are charged for. They are not sold on either page and the server refuses them. What players already own
 * stays in their save. If one starts to work, take it off this list.
 */
import type { StaffRole } from "./config";

export const RESTING_EQUIPMENT: ReadonlySet<string> = new Set(["cameras", "automation"]);
export const RESTING_RESEARCH: ReadonlySet<string> = new Set(["sec1", "sec2", "sec3", "log1", "log2", "log3"]);
export const RESTING_ROLES: ReadonlySet<StaffRole> = new Set<StaffRole>(["security"]);

export const NOT_FOR_SALE = "That does nothing right now, so it is not for sale.";
