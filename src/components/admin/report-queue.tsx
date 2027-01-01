"use client";

import { useState } from "react";
import Link from "next/link";
import { formatGameDateTime } from "@/components/format";
import { ActionButton, actionButtonClass } from "@/components/ui/action-button";
import { Panel } from "@/components/ui/panel";

export interface QueuedReport {
  id: string;
  reporterName: string;
  reportedUserId: string;
  reportedName: string;
  account: "active" | "suspended" | "deleted";
  contentLabel: string;
  reasonLabel: string;
  note: string;
  snapshot: string;
  createdAt: string;
}

const ACCOUNT_TONE: Record<QueuedReport["account"], string> = {
  active: "text-success",
  suspended: "text-danger",
  deleted: "text-ink-faint",
};

export function ReportQueue({ reports }: { reports: QueuedReport[] }) {
  const [open, setOpen] = useState(reports);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [failure, setFailure] = useState<{ id: string; message: string } | null>(null);

  async function close(id: string, status: "resolved" | "dismissed") {
    setPendingId(id);
    setFailure(null);
    try {
      const res = await fetch(`/api/admin/reports/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { error?: string } | null;
        setFailure({ id, message: data?.error ?? "The report was not updated. Try again." });
        return;
      }
      setOpen((prev) => prev.filter((report) => report.id !== id));
    } catch {
      setFailure({ id, message: "Connection error. The report was not updated." });
    } finally {
      setPendingId(null);
    }
  }

  if (open.length === 0) {
    return (
      <Panel variant="inset">
        <p className="text-sm text-ink-muted">No open reports on this page.</p>
      </Panel>
    );
  }

  return (
    <ul className="space-y-3">
      {open.map((report) => (
        <li key={report.id}>
          <Panel as="article" className="space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-sm font-semibold text-ink">{report.reasonLabel}</h2>
              <span className="text-[12px] text-ink-muted">
                {report.contentLabel} · {formatGameDateTime(report.createdAt)}
              </span>
            </div>
            <p className="break-words text-[13px] text-ink-muted">
              <span className="font-semibold text-ink">{report.reportedName}</span>{" "}
              <span className={ACCOUNT_TONE[report.account]}>({report.account})</span>, reported by{" "}
              <span className="text-ink">{report.reporterName}</span>
            </p>
            <blockquote className="whitespace-pre-wrap break-words rounded-control border border-edge bg-surface-sunken px-3 py-2 text-[13px] text-ink">
              {report.snapshot}
            </blockquote>
            {report.note && (
              <p className="break-words text-[13px] text-ink-muted">Reporter&apos;s note: {report.note}</p>
            )}
            {failure?.id === report.id && (
              <p role="alert" className="text-[12px] text-danger">
                {failure.message}
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <ActionButton
                size="sm"
                variant="primary"
                disabled={pendingId !== null}
                onClick={() => close(report.id, "resolved")}
              >
                Mark resolved
              </ActionButton>
              <ActionButton size="sm" disabled={pendingId !== null} onClick={() => close(report.id, "dismissed")}>
                Dismiss
              </ActionButton>
              {report.account !== "deleted" && (
                <Link
                  href={`/admin?q=${encodeURIComponent(report.reportedUserId)}`}
                  className={actionButtonClass({ variant: "danger", size: "sm" })}
                >
                  Suspension controls
                </Link>
              )}
            </div>
          </Panel>
        </li>
      ))}
    </ul>
  );
}
