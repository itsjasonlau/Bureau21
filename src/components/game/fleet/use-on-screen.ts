import { useEffect, type RefObject } from "react";

/** Marks an element with data-offscreen while it cannot be seen. fleet.css pauses every animation inside it. */
export function usePauseOffScreen(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new IntersectionObserver(([entry]) => {
      element.toggleAttribute("data-offscreen", !entry.isIntersecting);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);
}
