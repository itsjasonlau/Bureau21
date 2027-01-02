/** Prisma passes case-insensitive filters to ILIKE, where "_" and "%" are wildcards. */
export function escapeLike(text: string): string {
  return text.replace(/[\\%_]/g, "\\$&");
}

/** Prisma filter for "the same text, ignoring case". Use it for every name or email lookup. */
export function sameText(text: string): { equals: string; mode: "insensitive" } {
  return { equals: escapeLike(text), mode: "insensitive" };
}
