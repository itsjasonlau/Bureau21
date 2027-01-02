export type Reply<T> = { ok: true; data: T } | { ok: false; status: number; error: string; data: Partial<T> | null };

/** Sends one errand to the game and always comes back with something the player can read. */
export async function postErrand<T>(url: string, body?: object): Promise<Reply<T>> {
  try {
    const response = await fetch(url, {
      method: "POST",
      ...(body ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}),
    });
    // A crash page is not JSON.
    const data = (await response.json().catch(() => null)) as (T & { error?: string }) | null;
    if (response.ok && data) return { ok: true, data };
    return { ok: false, status: response.status, error: data?.error ?? "That did not work. Try again.", data };
  } catch {
    return { ok: false, status: 0, error: "Connection lost. Reload the page to see what you have, then try again.", data: null };
  }
}

export const count = (value: number) => value.toLocaleString("en-US");
export const plus = (value: number) => `${value < 0 ? "\u2212" : "+"}${count(Math.abs(value))}`;
