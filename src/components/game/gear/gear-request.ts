export type GearReply<T> = { ok: true; data: T } | { ok: false; error: string };

const LOST = "Connection lost. Try again.";

/** Sends one change to the game and always comes back with an answer the player can read. */
export async function gearRequest<T>(url: string, method: "POST" | "DELETE", body?: object): Promise<GearReply<T>> {
  try {
    const response = await fetch(url, {
      method,
      ...(body ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}),
    });
    const data = (await response.json()) as T & { error?: string };
    return response.ok ? { ok: true, data } : { ok: false, error: data.error ?? "That did not work. Try again." };
  } catch {
    return { ok: false, error: LOST };
  }
}
