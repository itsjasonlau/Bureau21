"use client";

import { useEffect, useRef, useState } from "react";
import { Panel } from "@/components/ui/panel";
import { DEFAULT_FILTERS, loadSavedScan, saveScan, scanBody, startingFilters, type ScanFilters, type ScanResponse } from "./scanner/filters";
import { ScanForm, type Syndicate } from "./scanner/scan-form";
import { ScanResults } from "./scanner/scan-results";

interface Props {
  syndicates: readonly Syndicate[];
  /** Level asked for by a link, such as from the watchlist. */
  level?: string;
  /** Run the remembered scan straight away. */
  isLastScan: boolean;
}

export function ScannerClient({ syndicates, level, isLastScan }: Props) {
  const [filters, setFilters] = useState<ScanFilters>(() => startingFilters(level));
  /** The filters behind the list on screen, so turning a page stays in the same scan. */
  const [listed, setListed] = useState<ScanFilters>(DEFAULT_FILTERS);
  const [scan, setScan] = useState<ScanResponse | null>(null);
  const [isScanning, setIsScanning] = useState(isLastScan);
  const [error, setError] = useState<string | null>(null);
  const problem = useRef<HTMLParagraphElement>(null);
  const [note, setNote] = useState<string | null>(null);

  async function run(wanted: ScanFilters, page: number) {
    setIsScanning(true);
    setError(null);
    if (wanted.cacheSearch && !saveScan(wanted)) setNote("Your browser would not remember this scan.");
    try {
      const res = await fetch("/api/game/battle/scanner", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(scanBody(wanted, page)),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "The scan did not work. Try again.");
        return;
      }
      setListed(wanted);
      setScan(data);
    } catch {
      setError("Connection error. Try again.");
    } finally {
      setIsScanning(false);
    }
  }

  // The page buttons sit at the end of a long list, far from where the error shows.
  useEffect(() => {
    if (error) problem.current?.scrollIntoView({ block: "center" });
  }, [error]);

  // The remembered scan lives in the browser, so it can only be read after the page has loaded.
  useEffect(() => {
    if (!isLastScan) return;
    const timer = setTimeout(() => {
      const saved = loadSavedScan();
      if (!saved) setNote("You have no remembered scan, so this one shows every pilot.");
      setFilters(saved ?? DEFAULT_FILTERS);
      void run(saved ?? DEFAULT_FILTERS, 1);
    }, 0);
    return () => clearTimeout(timer);
  }, [isLastScan]);

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,8fr)]">
      <ScanForm
        filters={filters}
        syndicates={syndicates}
        isScanning={isScanning}
        found={scan?.total ?? null}
        onChange={(key, value) => setFilters((current) => ({ ...current, [key]: value }))}
        onScan={() => {
          setNote(null);
          void run(filters, 1);
        }}
      />
      <div className="space-y-3">
        {error ? <Panel><p ref={problem} role="alert" className="text-[16px] text-danger">{error}</p></Panel> : null}
        {note ? <p role="status" className="text-[14px] text-ink-muted">{note}</p> : null}
        {scan ? <ScanResults scan={scan} isScanning={isScanning} onPage={(page) => void run(listed, page)} /> : error ? null : (
          <Panel>
            <h2 className="text-[20px] font-semibold text-ink">{isScanning ? "Scanning" : "No scan yet"}</h2>
            <p className="mt-1 text-[16px] text-ink-muted">{isScanning ? "Looking for pilots." : "Press Scan and the pilots show up here."}</p>
          </Panel>
        )}
        <p role="status" className="sr-only">{scan && !isScanning ? `${scan.total} pilots found` : ""}</p>
      </div>
    </div>
  );
}
