export interface ScanFilters {
  levelEnabled: boolean;
  levelMin: number;
  levelMax: number;
  killsEnabled: boolean;
  killsMin: number;
  killsMax: number;
  minAgeDaysEnabled: boolean;
  minAgeDays: number;
  gender: "" | "male" | "female";
  excludeWatchlist: boolean;
  sameSector: boolean;
  onlineOnly: boolean;
  excludeStaff: boolean;
  attackableOnly: boolean;
  syndicateFilter: string;
  sortBy: "id" | "level" | "kills";
  cacheSearch: boolean;
}

export interface ScanResult {
  id: string;
  odId: string;
  userId: string;
  callsign: string;
  level: number;
  characterSlug: string;
  kills: number;
  online: boolean;
  syndicateTag: string | null;
  syndicateName: string | null;
}

export interface ScanResponse {
  results: ScanResult[];
  total: number;
  page: number;
  totalPages: number;
}

export const LEVEL_MIN = 1;
export const LEVEL_MAX = 500;
const SAVED_SCAN_KEY = "bureau21_scanner_cache";

export const DEFAULT_FILTERS: ScanFilters = {
  levelEnabled: false,
  levelMin: LEVEL_MIN,
  levelMax: LEVEL_MAX,
  killsEnabled: false,
  killsMin: 0,
  killsMax: 9999,
  minAgeDaysEnabled: false,
  minAgeDays: 0,
  gender: "",
  excludeWatchlist: false,
  sameSector: false,
  onlineOnly: false,
  excludeStaff: false,
  attackableOnly: false,
  syndicateFilter: "any",
  sortBy: "level",
  cacheSearch: true,
};

/** Filters for a fresh form, set to one level when a link asked for it. */
export function startingFilters(level?: string): ScanFilters {
  const wanted = Number.parseInt(level ?? "", 10);
  const isLevel = wanted >= LEVEL_MIN && wanted <= LEVEL_MAX;
  return isLevel ? { ...DEFAULT_FILTERS, levelEnabled: true, levelMin: wanted, levelMax: wanted } : DEFAULT_FILTERS;
}

/** What the scanner API is asked for. Filters that are off are left out. */
export function scanBody(filters: ScanFilters, page: number): Record<string, unknown> {
  return {
    page,
    ...(filters.levelEnabled ? { levelMin: filters.levelMin, levelMax: filters.levelMax } : {}),
    ...(filters.minAgeDaysEnabled && filters.minAgeDays > 0 ? { minAgeDays: filters.minAgeDays } : {}),
    ...(filters.gender ? { gender: filters.gender } : {}),
    ...(filters.sameSector ? { sameSector: true } : {}),
    ...(filters.onlineOnly ? { onlineOnly: true } : {}),
    ...(filters.excludeWatchlist ? { excludeWatchlist: true } : {}),
    ...(filters.excludeStaff ? { excludeStaff: true } : {}),
    ...(filters.attackableOnly ? { attackableOnly: true } : {}),
    ...(filters.syndicateFilter !== "any" ? { syndicateFilter: filters.syndicateFilter } : {}),
    sortBy: filters.sortBy,
  };
}

/** Why the scan cannot run as filled in, or null when it can. */
export function scanProblem({ levelEnabled, levelMin, levelMax }: ScanFilters): string | null {
  if (!levelEnabled) return null;
  if (Math.min(levelMin, levelMax) < LEVEL_MIN || Math.max(levelMin, levelMax) > LEVEL_MAX) {
    return `Levels go from ${LEVEL_MIN} to ${LEVEL_MAX}.`;
  }
  return levelMin > levelMax ? "The first level has to be the lower one." : null;
}

/** How many filters behind "More filters" are on, so a hidden one is never a surprise. */
export function hiddenFilterCount(filters: ScanFilters): number {
  return [
    filters.sameSector,
    filters.excludeWatchlist,
    filters.excludeStaff,
    filters.gender !== "",
    filters.syndicateFilter !== "any",
    filters.minAgeDaysEnabled && filters.minAgeDays > 0,
  ].filter(Boolean).length;
}

/** Reads a saved scan. Anything missing falls back to its default; unreadable text gives null. */
export function parseSavedScan(text: string | null): ScanFilters | null {
  if (!text) return null;
  try {
    const saved: unknown = JSON.parse(text);
    return saved && typeof saved === "object" && !Array.isArray(saved) ? { ...DEFAULT_FILTERS, ...saved } : null;
  } catch {
    return null;
  }
}

export function loadSavedScan(): ScanFilters | null {
  try {
    return parseSavedScan(localStorage.getItem(SAVED_SCAN_KEY));
  } catch {
    return null;
  }
}

/** False when the browser would not store it. */
export function saveScan(filters: ScanFilters): boolean {
  try {
    localStorage.setItem(SAVED_SCAN_KEY, JSON.stringify(filters));
    return true;
  } catch {
    return false;
  }
}
