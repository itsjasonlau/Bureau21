"use client";

import type { FormEvent } from "react";
import { ActionButton } from "@/components/ui/action-button";
import { Paper, Stamp } from "@/components/ui/paper";
import { GAME_CONSTANTS } from "@/lib/constants";
import { hiddenFilterCount, LEVEL_MAX, LEVEL_MIN, scanProblem, type ScanFilters } from "./filters";
import { Check, Choice, NumberBox } from "./form-fields";

export interface Syndicate { id: string; name: string; tag: string }

type SetFilter = <K extends keyof ScanFilters>(key: K, value: ScanFilters[K]) => void;

interface Props {
  filters: ScanFilters;
  syndicates: readonly Syndicate[];
  isScanning: boolean;
  /** Pilots the last scan found, or null before the first one. */
  found: number | null;
  onChange: SetFilter;
  onScan: () => void;
}

export function ScanForm({ filters, syndicates, isScanning, found, onChange, onScan }: Props) {
  const problem = scanProblem(filters);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!problem && !isScanning) onScan();
  }

  return (
    <Paper form="Form 21" subject="Scan request" className="overflow-x-clip">
      <form onSubmit={submit} noValidate>
        <h2 className="text-[18px] font-semibold">Who are you looking for?</h2>
        <p className="mb-2 mt-1 text-[14px] text-[rgb(var(--t-paper-faint))]">Leave every box empty to see all pilots.</p>

        <Check label="Online now" hint="Did something in the last 15 minutes" checked={filters.onlineOnly} onChange={(on) => onChange("onlineOnly", on)} />
        <Check
          label="Can be attacked"
          hint={`Leaves out pilots too low for your level, and low level pilots in their first ${GAME_CONSTANTS.NEWBIE_PROTECTION_DAYS} days`}
          checked={filters.attackableOnly}
          onChange={(on) => onChange("attackableOnly", on)}
        />
        <Check label="Only some levels" checked={filters.levelEnabled} onChange={(on) => onChange("levelEnabled", on)} />
        {filters.levelEnabled ? (
          <div className="flex items-center gap-2 pb-2 pl-8 text-[14px]">
            <NumberBox label="Lowest level" value={filters.levelMin} min={LEVEL_MIN} max={LEVEL_MAX} onChange={(n) => onChange("levelMin", n)} />
            to
            <NumberBox label="Highest level" value={filters.levelMax} min={LEVEL_MIN} max={LEVEL_MAX} onChange={(n) => onChange("levelMax", n)} />
          </div>
        ) : null}

        <MoreFilters filters={filters} syndicates={syndicates} onChange={onChange} />

        <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
          <ActionButton type="submit" variant="primary" className="min-w-36 flex-1" disabled={problem !== null} loading={isScanning} loadingLabel="Scanning">
            Scan
          </ActionButton>
          {found !== null && !isScanning ? <Stamp isGood={found > 0}>{found > 0 ? `${found} found` : "None found"}</Stamp> : null}
        </div>
        {problem ? <p role="alert" className="mt-2 text-[14px] font-semibold text-[rgb(var(--t-stamp-bad))]">{problem}</p> : null}
      </form>
    </Paper>
  );
}

const isNamed = (filter: string) => !["any", "none", "not_mine"].includes(filter);

function MoreFilters({ filters, syndicates, onChange }: Pick<Props, "filters" | "syndicates" | "onChange">) {
  const on = hiddenFilterCount(filters);
  const isGone = isNamed(filters.syndicateFilter) && !syndicates.some((s) => s.id === filters.syndicateFilter);
  return (
    <details className="group mt-2 border-y border-[rgb(var(--t-paper-edge))]">
      <summary className="flex min-h-[48px] cursor-pointer items-center justify-between gap-3 text-[16px] font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-[rgb(var(--t-paper-ink))] [&::-webkit-details-marker]:hidden">
        More filters
        <span className="text-[14px] font-normal text-[rgb(var(--t-paper-faint))]">{on > 0 ? `${on} on. ` : ""}<span className="underline underline-offset-4 group-open:hidden">Show</span><span className="hidden underline underline-offset-4 group-open:inline">Hide</span></span>
      </summary>
      <div className="space-y-4 pb-4">
        <div>
          <Check label="In the same sector as me" checked={filters.sameSector} onChange={(v) => onChange("sameSector", v)} />
          <Check label="Not on my watchlist" checked={filters.excludeWatchlist} onChange={(v) => onChange("excludeWatchlist", v)} />
          <Check label="Not Bureau staff" checked={filters.excludeStaff} onChange={(v) => onChange("excludeStaff", v)} />
          <Check label="Playing for a while" checked={filters.minAgeDaysEnabled} onChange={(v) => onChange("minAgeDaysEnabled", v)} />
          {filters.minAgeDaysEnabled ? (
            <div className="flex items-center gap-2 pb-2 pl-8 text-[14px]">
              At least
              <NumberBox label="Fewest days since they joined" value={filters.minAgeDays} min={0} onChange={(n) => onChange("minAgeDays", n)} />
              days
            </div>
          ) : null}
        </div>
        <Choice label="Gender" value={filters.gender} onChange={(v) => onChange("gender", v as ScanFilters["gender"])}>
          <option value="">Any</option>
          <option value="male">Male</option>
          <option value="female">Female</option>
        </Choice>
        <Choice label="Syndicate" value={filters.syndicateFilter} onChange={(v) => onChange("syndicateFilter", v)}>
          <option value="any">Any, or none</option>
          <option value="none">Not in a syndicate</option>
          <option value="not_mine">In a syndicate, but not mine</option>
          {isGone ? <option value={filters.syndicateFilter}>A syndicate that has closed</option> : null}
          {syndicates.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </Choice>
        <Choice label="Order" value={filters.sortBy} onChange={(v) => onChange("sortBy", v as ScanFilters["sortBy"])}>
          <option value="level">Lowest level first</option>
          <option value="kills">Most kills first</option>
          <option value="id">Joined first</option>
        </Choice>
        <Check
          label="Remember this scan"
          hint="Last scan on the Battle page runs it again"
          checked={filters.cacheSearch}
          onChange={(v) => onChange("cacheSearch", v)}
        />
      </div>
    </details>
  );
}
