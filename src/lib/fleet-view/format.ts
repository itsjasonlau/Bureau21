import { SHIPS } from "@/lib/fleet/config";
import { SHIP_KEYS, type ShipCounts } from "@/lib/fleet/types";
import { hktDayNumber } from "@/lib/hkt";

const SECOND_MS = 1000;
const MINUTE_MS = 60 * SECOND_MS;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

const HKT = "Asia/Hong_Kong";
const clockFormat = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: HKT });
const dayFormat = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: HKT });

export function formatNumber(value: number): string {
  return value.toLocaleString("en-US");
}

export function formatTons(tons: number): string {
  return `${formatNumber(tons)} ${tons === 1 ? "ton" : "tons"}`;
}

/** "3 Clerks, 1 Bailiff". Empty string when there are no ships. */
export function describeShips(ships: ShipCounts): string {
  return SHIP_KEYS.filter((key) => ships[key] > 0)
    .map((key) => `${formatNumber(ships[key])} ${SHIPS[key].name}${ships[key] === 1 ? "" : "s"}`)
    .join(", ");
}

/** "2d 4h", "1d", "3h 12m", "12m 05s", "45s". Never negative. */
export function formatCountdown(ms: number): string {
  const left = Math.max(0, Math.ceil(ms / SECOND_MS)) * SECOND_MS;
  const days = Math.floor(left / DAY_MS);
  const hours = Math.floor((left % DAY_MS) / HOUR_MS);
  const minutes = Math.floor((left % HOUR_MS) / MINUTE_MS);
  const seconds = Math.floor((left % MINUTE_MS) / SECOND_MS);
  if (days > 0) return hours > 0 ? `${days}d ${hours}h` : `${days}d`;
  if (hours > 0) return `${hours}h ${String(minutes).padStart(2, "0")}m`;
  if (minutes > 0) return `${minutes}m ${String(seconds).padStart(2, "0")}s`;
  return `${seconds}s`;
}

/** "45 minutes", "1 hour", "2 hours 10 minutes". */
export function formatDuration(ms: number): string {
  const totalMinutes = Math.round(ms / MINUTE_MS);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  const parts = [
    hours > 0 ? `${hours} ${hours === 1 ? "hour" : "hours"}` : null,
    minutes > 0 || hours === 0 ? `${minutes} ${minutes === 1 ? "minute" : "minutes"}` : null,
  ];
  return parts.filter(Boolean).join(" ");
}

export function formatHour(hour: number): string {
  return `${String(hour).padStart(2, "0")}:00`;
}

/** "today at 20:00 HKT", "tomorrow at 20:00 HKT", "Sat 9 Jan at 20:00 HKT". */
export function formatMoment(ms: number, nowMs: number): string {
  const date = new Date(ms);
  const daysAway = hktDayNumber(date) - hktDayNumber(new Date(nowMs));
  const clock = `${clockFormat.format(date)} HKT`;
  if (daysAway === 0) return `today at ${clock}`;
  if (daysAway === 1) return `tomorrow at ${clock}`;
  if (daysAway === -1) return `yesterday at ${clock}`;
  return `${dayFormat.format(date).replace(",", "")} at ${clock}`;
}
