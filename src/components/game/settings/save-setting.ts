/** Saves one setting. Resolves to what went wrong, or null when it is saved. */
export async function saveSetting(change: Record<string, unknown>): Promise<string | null> {
  try {
    const res = await fetch("/api/game/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(change),
    });
    if (res.ok) return null;
    const data = (await res.json().catch(() => null)) as { error?: string } | null;
    return data?.error ?? "That was not saved. Try again.";
  } catch {
    return "Connection error. Try again.";
  }
}
