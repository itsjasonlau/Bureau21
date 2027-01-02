import type { FleetCommandResponse, FleetState } from "@/lib/fleet/types";
import { appliedResponse } from "@/lib/fleet-view/applied";

export const KEY_LIFE_MS = 2 * 60 * 1000;

interface Attempt {
  command: string;
  body: object;
  key: string;
  usedAt: number;
  /** When a state last came in that did not show the command. */
  checkedAt: number;
  /** The state the player saw when they first sent it. */
  before: FleetState | null;
  /** Called once if a later state shows that the command went through. Set after an answer went missing. */
  onApplied: ((response: FleetCommandResponse) => void) | null;
}

/**
 * Idempotency keys for fleet commands. A command keeps its key while its
 * outcome is unknown, so a retry can never spend ships or alloy twice. The key
 * is dropped after a clear answer, when the state shows the command went
 * through, or when a state after two minutes still does not show it, so the
 * same order can be given again. A player who was offline keeps the key.
 */
export class RequestKeys {
  private readonly open = new Map<string, Attempt>();

  constructor(private readonly createKey: () => string = () => crypto.randomUUID()) {}

  keyFor(command: string, body: object, before: FleetState | null, nowMs: number): string {
    const id = attemptId(command, body);
    const kept = this.open.get(id);
    const isFresh = kept !== undefined && (nowMs - kept.usedAt < KEY_LIFE_MS || kept.checkedAt - kept.usedAt < KEY_LIFE_MS);
    const attempt = isFresh ? kept : { command, body, key: this.createKey(), before };
    this.open.set(id, { ...attempt, usedAt: nowMs, checkedAt: nowMs, onApplied: null });
    return attempt.key;
  }

  /** A clear answer came back. */
  settle(command: string, body: object): void {
    this.open.delete(attemptId(command, body));
  }

  /** No clear answer. Watch the coming states for a sign that it went through after all. */
  watch(command: string, body: object, onApplied: (response: FleetCommandResponse) => void): void {
    const id = attemptId(command, body);
    const attempt = this.open.get(id);
    if (attempt) this.open.set(id, { ...attempt, onApplied });
  }

  /** Call with every new state. */
  reconcile(state: FleetState, nowMs: number): void {
    for (const [id, attempt] of [...this.open]) {
      if (!attempt.onApplied) continue;
      const response = appliedResponse(attempt.command, attempt.body, attempt.before, state);
      if (!response) {
        this.open.set(id, { ...attempt, checkedAt: nowMs });
        continue;
      }
      this.open.delete(id);
      attempt.onApplied(response);
    }
  }
}

function attemptId(command: string, body: object): string {
  return `${command}:${JSON.stringify(body)}`;
}

/** Whether the server gave a clear yes or no. `status` is null when no answer came back. */
export function isDefinite(status: number | null): boolean {
  return status !== null && status < 500 && status !== 429;
}
