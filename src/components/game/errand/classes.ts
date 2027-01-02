import { courseBonus, type ActiveCourseSlug } from "@/lib/course-effects";

const GIVES: Record<ActiveCourseSlug, string> = {
  asteroid_mining: "More ore from the Mining Rig",
  void_fishing: "Better catches at the Fishing Hut",
  smelting: "More credits for ore at the Refinery",
  xenobiology: "More XP from expeditions",
};

/** What each open class does for a pilot, in plain words. */
export const CLASS_GIVES: Readonly<Record<string, string>> = GIVES;

/** The bonus these points give now, such as "+0.4%". */
export function bonusText(slug: string, points: number): string {
  return `+${Number((courseBonus(slug, points) * 100).toFixed(2))}%`;
}
