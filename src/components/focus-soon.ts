/** Moves keyboard focus to an element that the current update is about to put on the page. */
export function focusSoon(id: string): void {
  requestAnimationFrame(() => document.getElementById(id)?.focus());
}
