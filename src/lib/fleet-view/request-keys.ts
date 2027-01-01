/**
 * Idempotency keys for fleet commands. The same command keeps its key until
 * the server gives a definite answer, so a retry after a dropped connection
 * can never spend ships or alloy twice.
 */
export class RequestKeys {
  private readonly open = new Map<string, string>();

  constructor(private readonly createKey: () => string = () => crypto.randomUUID()) {}

  keyFor(command: string, body: object): string {
    const attempt = attemptId(command, body);
    const existing = this.open.get(attempt);
    if (existing) return existing;
    const key = this.createKey();
    this.open.set(attempt, key);
    return key;
  }

  /** Call once the outcome is known. `status` is null when no answer came back. */
  settle(command: string, body: object, status: number | null): void {
    if (!isDefinite(status)) return;
    this.open.delete(attemptId(command, body));
  }
}

function attemptId(command: string, body: object): string {
  return `${command}:${JSON.stringify(body)}`;
}

function isDefinite(status: number | null): boolean {
  return status !== null && status < 500 && status !== 429;
}
