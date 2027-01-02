import { formatSignedStat } from "@/components/format";
import { Panel } from "@/components/ui/panel";

export interface FightLog {
  id: string;
  opponentName: string;
  result: string;
  xpGained: number;
  creditsGained: number;
  createdAt: string;
}

export function LastFights({ logs }: { logs: readonly FightLog[] }) {
  return (
    <Panel>
      <h2 className="text-[18px] font-semibold text-ink">Your last fights</h2>
      {logs.length === 0 ? <p className="mt-1 text-[14px] text-ink-muted">None yet.</p> : (
        <ul className="mt-2 divide-y divide-edge">
          {logs.map((log) => {
            const isWon = log.result === "win";
            return (
              <li key={log.id} className="flex items-baseline gap-3 py-2.5 text-[14px]">
                <span className={`w-10 shrink-0 font-semibold ${isWon ? "text-success" : "text-danger"}`}>{isWon ? "Won" : "Lost"}</span>
                <span className="min-w-0 flex-1 truncate text-ink">{log.opponentName}</span>
                <span className="shrink-0 text-right tabular-nums text-ink-muted">+{log.xpGained} XP, {formatSignedStat(log.creditsGained)} credits</span>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}
